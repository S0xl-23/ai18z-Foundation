// Browser only: talks to the visitor's Solana wallet. Imported from click handlers, never on load.
import { TOKEN_DECIMALS, TOKEN_MINT, toRawTokens } from "./credits-shared";

type WalletKey = { toString(): string };
type Wallet = {
  publicKey?: WalletKey | null;
  connect(options?: { onlyIfTrusted: boolean }): Promise<unknown>;
  disconnect?(): Promise<unknown>;
  signAndSendTransaction(transaction: unknown): Promise<{ signature: string }>;
};

export class NoWalletError extends Error {}

function findWallet(): Wallet {
  const globals = window as unknown as Record<string, unknown>;
  const phantom = globals["phantom"] as { solana?: Wallet } | undefined;
  const wallet = phantom?.solana ?? (globals["solflare"] as Wallet | undefined) ?? (globals["solana"] as Wallet | undefined);
  if (!wallet) throw new NoWalletError("No Solana wallet found");
  return wallet;
}

/** Asks the wallet to connect and returns its address. */
export async function connectWallet(): Promise<string> {
  const wallet = findWallet();
  const answer = (await wallet.connect()) as { publicKey?: WalletKey } | undefined;
  const key = answer?.publicKey ?? wallet.publicKey;
  if (!key) throw new Error("The wallet gave no address");
  return key.toString();
}

/** The address of a wallet this site was connected to before, without asking; null otherwise. */
export async function reconnectWallet(): Promise<string | null> {
  try {
    const wallet = findWallet();
    const answer = (await wallet.connect({ onlyIfTrusted: true })) as { publicKey?: WalletKey } | undefined;
    return (answer?.publicKey ?? wallet.publicKey)?.toString() ?? null;
  } catch {
    return null;
  }
}

export async function disconnectWallet(): Promise<void> {
  try {
    await findWallet().disconnect?.();
  } catch {
    // Nothing to disconnect.
  }
}

/** Asks the wallet to burn whole tokens, with the account's note attached. Returns the transaction. */
export async function sendBurn(input: {
  wallet: string;
  tokenAccount: string;
  tokens: number;
  memo: string;
  blockhash: string;
}): Promise<string> {
  const [{ PublicKey, Transaction, TransactionInstruction }, { Buffer }] = await Promise.all([
    import("@solana/web3.js"),
    import("buffer"),
  ]);
  const owner = new PublicKey(input.wallet);
  // Token program "BurnChecked": the amount and decimals must both match the token.
  const data = Buffer.alloc(10);
  data.writeUInt8(15, 0);
  data.writeBigUInt64LE(toRawTokens(input.tokens), 1);
  data.writeUInt8(TOKEN_DECIMALS, 9);
  const transaction = new Transaction();
  transaction.add(
    new TransactionInstruction({
      programId: new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"),
      keys: [
        { pubkey: new PublicKey(input.tokenAccount), isSigner: false, isWritable: true },
        { pubkey: new PublicKey(TOKEN_MINT), isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: true, isWritable: false },
      ],
      data,
    }),
    new TransactionInstruction({
      programId: new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"),
      keys: [],
      data: Buffer.from(input.memo, "utf8"),
    }),
  );
  transaction.feePayer = owner;
  transaction.recentBlockhash = input.blockhash as NonNullable<typeof transaction.recentBlockhash>;
  const { signature } = await findWallet().signAndSendTransaction(transaction);
  return signature;
}
