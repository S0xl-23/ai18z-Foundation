// Rules for turning burned tokens into credits, shared by the page, the server and tests.
export const TOKEN_MINT = "eKJLLykfh1ZMAA9NuqLAiyhYH2ki5npWLXro2tYd18z";
export const TOKEN_DECIMALS = 6;
/** The owner's rate: this many tokens burned gives this many credits. */
export const BURN_PACK_TOKENS = 3_500_000;
export const BURN_PACK_CREDITS = 50;
/** How many packs can be burned in one go. */
export const BURN_PACK_CHOICES = [1, 2, 5] as const;

const RAW_PER_TOKEN = 10n ** BigInt(TOKEN_DECIMALS);

/** Tokens in the chain's smallest unit. */
export const toRawTokens = (tokens: number): bigint => BigInt(tokens) * RAW_PER_TOKEN;

/** Whole tokens for display, from the chain's smallest unit. */
export const fromRawTokens = (raw: bigint | number | string): number =>
  Number(BigInt(raw) / RAW_PER_TOKEN);

/** Credits for a burn, at the owner's rate, rounded down to whole credits. */
export const creditsForBurn = (raw: bigint): number =>
  Number((raw * BigInt(BURN_PACK_CREDITS)) / toRawTokens(BURN_PACK_TOKENS));

/** The note written into a burn so it can only be credited to the account that made it. */
export const burnMemo = (userId: string) => `ai18z:${userId}`;

export const isSignature = (value: unknown): value is string =>
  typeof value === "string" && /^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(value);

export const isWalletAddress = (value: unknown): value is string =>
  typeof value === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);

/** A wallet address shortened for lists: its first and last four characters. */
export const shortAddress = (address: string): string =>
  address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;

export type BurnReading =
  | { ok: true; tokens: bigint; wallet: string }
  | { ok: false; reason: "failed" | "no_burn" | "other_account" };

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

/**
 * What a Solana transaction (as the network reports it, parsed) burned of our token. It counts
 * only when the transaction succeeded, burned this token, and carries this account's note.
 */
export function readBurn(transaction: unknown, memo: string): BurnReading {
  const tx = asRecord(transaction);
  if (asRecord(tx["meta"])["err"] != null) return { ok: false, reason: "failed" };
  const message = asRecord(asRecord(tx["transaction"])["message"]);
  const instructions = Array.isArray(message["instructions"]) ? message["instructions"] : [];
  let tokens = 0n;
  let wallet = "";
  let noted = false;
  for (const item of instructions) {
    const instruction = asRecord(item);
    if (instruction["program"] === "spl-memo" && instruction["parsed"] === memo) noted = true;
    if (instruction["program"] !== "spl-token") continue;
    const parsed = asRecord(instruction["parsed"]);
    const info = asRecord(parsed["info"]);
    if (info["mint"] !== TOKEN_MINT) continue;
    const amount =
      parsed["type"] === "burnChecked"
        ? asRecord(info["tokenAmount"])["amount"]
        : parsed["type"] === "burn"
          ? info["amount"]
          : null;
    if (typeof amount !== "string" || !/^\d+$/.test(amount)) continue;
    tokens += BigInt(amount);
    if (typeof info["authority"] === "string") wallet = info["authority"];
  }
  if (tokens === 0n) return { ok: false, reason: "no_burn" };
  if (!noted) return { ok: false, reason: "other_account" };
  return { ok: true, tokens, wallet };
}

export type ClaimResult =
  | { status: "credited"; credits: number; tokens: number }
  | { status: "pending" }
  | { status: "rejected"; message: string };

export const BURN_REJECTIONS = {
  failed: "That transaction failed on Solana, so nothing was burned.",
  no_burn: "That transaction didn't burn the ai18z token.",
  other_account: "That burn wasn't made from this ai18z account, so it can't be credited here.",
  taken: "That burn was already credited to another account.",
} as const;
