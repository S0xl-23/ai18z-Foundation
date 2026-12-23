import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  BURN_REJECTIONS,
  TOKEN_MINT,
  burnMemo,
  creditsForBurn,
  fromRawTokens,
  readBurn,
  type ClaimResult,
} from "./credits-shared";

// The network is read by the server, never the browser, so a burn is checked where it can't be faked.
async function solana(method: string, params: unknown[]): Promise<unknown> {
  const url = process.env["SOLANA_RPC_URL"] ?? "https://api.mainnet-beta.solana.com";
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!response.ok) throw new Error(`Solana answered ${response.status}`);
  const body = (await response.json()) as { result?: unknown; error?: { message?: string } };
  if (body.error) throw new Error(body.error.message ?? "Solana refused the request");
  return body.result;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

export type BurnSetup = {
  memo: string;
  blockhash: string;
  /** The wallet's account holding the token, or null when it holds none. */
  tokenAccount: string | null;
  /** Whole tokens the wallet holds. */
  balance: number;
};

/** The wallet's account holding the most of the token, and everything it holds across accounts. */
async function tokenHoldings(wallet: string) {
  const accounts = await solana("getTokenAccountsByOwner", [
    wallet,
    { mint: TOKEN_MINT },
    { encoding: "jsonParsed" },
  ]);
  let tokenAccount: string | null = null;
  let most = -1n;
  let total = 0n;
  const list = asRecord(accounts)["value"];
  for (const item of Array.isArray(list) ? list : []) {
    const entry = asRecord(item);
    const info = asRecord(asRecord(asRecord(asRecord(entry["account"])["data"])["parsed"])["info"]);
    const amount = asRecord(info["tokenAmount"])["amount"];
    if (typeof amount !== "string" || typeof entry["pubkey"] !== "string") continue;
    total += BigInt(amount);
    if (BigInt(amount) > most) {
      most = BigInt(amount);
      tokenAccount = entry["pubkey"];
    }
  }
  return { tokenAccount, most, total };
}

export type WalletBalance = {
  /** Whole ai18z tokens the wallet holds. */
  tokens: number;
  /** SOL the wallet holds, which pays the network fee for a burn. */
  sol: number;
};

/** What a wallet holds, as anyone can read it on Solana. */
export async function walletBalance(wallet: string): Promise<WalletBalance> {
  const [holdings, lamports] = await Promise.all([
    tokenHoldings(wallet),
    solana("getBalance", [wallet, { commitment: "confirmed" }]),
  ]);
  const value = asRecord(lamports)["value"];
  return {
    tokens: fromRawTokens(holdings.total),
    sol: typeof value === "number" ? value / 1_000_000_000 : 0,
  };
}

/** What the browser needs to prepare a burn from this wallet for this account. */
export async function burnSetup(userId: string, wallet: string): Promise<BurnSetup> {
  const [{ tokenAccount, most }, latest] = await Promise.all([
    tokenHoldings(wallet),
    solana("getLatestBlockhash", [{ commitment: "finalized" }]),
  ]);
  const blockhash = asRecord(asRecord(latest)["value"])["blockhash"];
  if (typeof blockhash !== "string") throw new Error("Solana gave no blockhash");
  return { memo: burnMemo(userId), blockhash, tokenAccount, balance: most > 0n ? fromRawTokens(most) : 0 };
}

/** Checks a burn on Solana and credits it to the caller, once. */
export async function claimBurn(userId: string, signature: string): Promise<ClaimResult> {
  const transaction = await solana("getTransaction", [
    signature,
    { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 1 },
  ]);
  if (!transaction) return { status: "pending" };
  const burn = readBurn(transaction, burnMemo(userId));
  if (!burn.ok) return { status: "rejected", message: BURN_REJECTIONS[burn.reason] };

  const credits = creditsForBurn(burn.tokens);
  const tokens = fromRawTokens(burn.tokens);
  const { error } = await supabaseAdmin.from("token_burns").insert({
    signature,
    user_id: userId,
    wallet: burn.wallet,
    tokens: Number(burn.tokens),
    credits,
  });
  if (error) {
    if (error.code !== "23505") throw new Error(error.message);
    // Already recorded: fine when it was this account, refused when it was someone else's.
    const existing = await supabaseAdmin
      .from("token_burns")
      .select("user_id")
      .eq("signature", signature)
      .maybeSingle();
    if (existing.data?.user_id !== userId) return { status: "rejected", message: BURN_REJECTIONS.taken };
  }
  return { status: "credited", credits, tokens };
}
