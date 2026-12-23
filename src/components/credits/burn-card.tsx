import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Flame } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ChoiceGroup } from "@/components/chat/agent-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NoWalletError, connectWallet, sendBurn } from "@/lib/burn-wallet";
import {
  BURN_PACK_CHOICES,
  BURN_PACK_CREDITS,
  BURN_PACK_TOKENS,
  TOKEN_MINT,
  isSignature,
  type ClaimResult,
} from "@/lib/credits-shared";
import { claimTokenBurn, getBurnSetup } from "@/lib/credits.functions";

const PENDING_KEY = "ai18z:pending-burn";
const number = (value: number) => value.toLocaleString("en");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A problem the person can read as it is. */
class BurnProblem extends Error {}

/**
 * Burning tokens for credits, for a signed-in account: choose an amount, approve it in the
 * wallet, and the burn is checked on Solana and credited. Shared by the Credits and Wallet pages.
 */
export function BurnCard({ onWallet }: { onWallet?: (wallet: string) => void }) {
  const queryClient = useQueryClient();
  const fetchSetup = useServerFn(getBurnSetup);
  const claim = useServerFn(claimTokenBurn);

  const [packs, setPacks] = useState("1");
  const [confirming, setConfirming] = useState(false);
  const [signature, setSignature] = useState("");
  const tokens = Number(packs) * BURN_PACK_TOKENS;
  const earns = Number(packs) * BURN_PACK_CREDITS;

  // A burn that was sent but not yet credited survives a reload, so it is never lost.
  useEffect(() => {
    const pending = window.localStorage.getItem(PENDING_KEY);
    if (pending) setSignature(pending);
  }, []);

  const credit = async (sent: string, tries: number): Promise<ClaimResult> => {
    let result: ClaimResult = { status: "pending" };
    for (let attempt = 0; attempt < tries; attempt += 1) {
      result = await claim({ data: { signature: sent } });
      if (result.status !== "pending") break;
      if (attempt < tries - 1) await wait(3000);
    }
    if (result.status !== "pending") {
      window.localStorage.removeItem(PENDING_KEY);
      setSignature("");
    }
    return result;
  };

  const report = async (result: ClaimResult) => {
    if (result.status === "credited") {
      // The person's credits, and the burn figures everyone sees.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["credits"] }),
        queryClient.invalidateQueries({ queryKey: ["burn-feed"] }),
        queryClient.invalidateQueries({ queryKey: ["wallet-balance"] }),
      ]);
      toast.success(`${number(result.credits)} credits added for ${number(result.tokens)} tokens burned`);
    } else if (result.status === "rejected") {
      toast.error(result.message);
    } else {
      toast.message("Solana hasn't confirmed this burn yet. Check it again in a minute.");
    }
  };

  const burn = useMutation({
    mutationFn: async () => {
      const wallet = await connectWallet();
      onWallet?.(wallet);
      const setup = await fetchSetup({ data: { wallet } });
      if (!setup) throw new BurnProblem("Solana couldn't be reached. Nothing was burned. Try again in a moment.");
      if (!setup.tokenAccount || setup.balance < tokens) {
        throw new BurnProblem(
          `This wallet holds ${number(setup.balance)} tokens. This burn needs ${number(tokens)}. Nothing was burned.`,
        );
      }
      const sent = await sendBurn({
        wallet,
        tokenAccount: setup.tokenAccount,
        tokens,
        memo: setup.memo,
        blockhash: setup.blockhash,
      });
      window.localStorage.setItem(PENDING_KEY, sent);
      setSignature(sent);
      return credit(sent, 15);
    },
    onSuccess: report,
    onError: (error) => {
      if (error instanceof NoWalletError) {
        toast.error("No Solana wallet was found in this browser. Install Phantom or Solflare, then try again.");
      } else if (error instanceof BurnProblem) {
        toast.error(error.message);
      } else {
        toast.error("The wallet didn't complete the burn. If it was cancelled, nothing was burned.");
      }
    },
    onSettled: () => setConfirming(false),
  });

  const check = useMutation({
    mutationFn: (sent: string) => credit(sent, 1),
    onSuccess: report,
    onError: () => toast.error("The burn couldn't be checked. Try again in a moment."),
  });

  const handleCheck = (event: FormEvent) => {
    event.preventDefault();
    const sent = signature.trim();
    if (!isSignature(sent)) {
      toast.error("That doesn't look like a Solana transaction. Paste the transaction signature.");
      return;
    }
    check.mutate(sent);
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-6 sm:p-8" aria-labelledby="burn">
      <h2 id="burn" className="text-lg font-medium">
        Burn tokens for credits
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {number(BURN_PACK_TOKENS)} tokens burned gives {BURN_PACK_CREDITS} credits. Your Solana
        wallet asks you to approve the burn. Burned tokens are destroyed for good: they can’t be
        returned, and credits can’t be turned back into tokens.
      </p>
      <p className="mt-3 font-mono text-xs break-all text-quiet">Token: {TOKEN_MINT}</p>
      <div className="mt-5">
        <ChoiceGroup
          label="How much to burn"
          value={packs}
          columns="sm:grid-cols-3"
          options={BURN_PACK_CHOICES.map((count) => ({
            value: String(count),
            label: `${number(count * BURN_PACK_TOKENS)} tokens`,
            hint: `${number(count * BURN_PACK_CREDITS)} credits`,
          }))}
          onChange={(value) => {
            setPacks(value);
            setConfirming(false);
          }}
        />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          disabled={burn.isPending}
          onClick={() => (confirming ? burn.mutate() : setConfirming(true))}
        >
          <Flame />
          {burn.isPending
            ? "Waiting for your wallet and Solana…"
            : confirming
              ? `Confirm: burn ${number(tokens)} tokens for good`
              : `Burn ${number(tokens)} tokens for ${number(earns)} credits`}
        </Button>
        {confirming && !burn.isPending ? (
          <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        ) : null}
      </div>

      <form onSubmit={handleCheck} className="mt-8 grid gap-2 border-t border-border pt-6">
        <Label htmlFor="burn-signature">Burned but no credits yet?</Label>
        <p className="text-xs text-muted-foreground">
          Paste the burn’s transaction signature from your wallet. Only burns started on ai18z
          from your account can be credited, and each one counts once.
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input
            id="burn-signature"
            value={signature}
            placeholder="Transaction signature"
            className="font-mono text-xs"
            onChange={(event) => setSignature(event.target.value)}
          />
          <Button type="submit" variant="outline" disabled={check.isPending || burn.isPending}>
            {check.isPending ? "Checking…" : "Check burn"}
          </Button>
        </div>
      </form>
    </section>
  );
}
