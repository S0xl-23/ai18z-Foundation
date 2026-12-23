import type { CSSProperties } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, RefreshCw, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { BurnCard } from "@/components/credits/burn-card";
import { FlowField } from "@/components/flow-field";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { NoWalletError, connectWallet, disconnectWallet, reconnectWallet } from "@/lib/burn-wallet";
import {
  BURN_FEED_REFRESH_MS,
  burnTotalsQuery,
  recentBurnsQuery,
  type PublicBurn,
} from "@/lib/credits";
import { BURN_PACK_CREDITS, BURN_PACK_TOKENS, TOKEN_MINT, shortAddress } from "@/lib/credits-shared";
import { getWalletBalance } from "@/lib/credits.functions";
import { rememberDestination } from "@/lib/sign-in-destination";

const TITLE = "Wallet — burn the ai18z token for agent credits";
const DESCRIPTION =
  "Connect your Solana wallet to see your ai18z token balance, burn tokens for agent credits, and watch every burn counted live.";

export const Route = createFileRoute("/wallet")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WalletPage,
});

const number = (value: number) => value.toLocaleString("en");
const when = (iso: string) =>
  new Date(iso).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function WalletPage() {
  const queryClient = useQueryClient();
  const fetchBalance = useServerFn(getWalletBalance);
  const [wallet, setWallet] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  // null until the browser has said whether someone is signed in.
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    // A wallet that was connected here before comes back without asking again.
    void reconnectWallet().then((address) => {
      if (address) setWallet(address);
    });
  }, []);

  const live = { refetchInterval: BURN_FEED_REFRESH_MS } as const;
  const totals = useQuery({ ...burnTotalsQuery, ...live });
  const recent = useQuery({ ...recentBurnsQuery(null), ...live });
  const mine = useQuery({ ...recentBurnsQuery(wallet), ...live, enabled: wallet !== null });
  const balance = useQuery({
    queryKey: ["wallet-balance", wallet],
    enabled: wallet !== null,
    refetchInterval: 30_000,
    queryFn: async () => {
      const result = await fetchBalance({ data: { wallet: wallet ?? "" } });
      if (!result) throw new Error("Solana couldn't be reached");
      return result;
    },
  });

  const connect = async () => {
    setConnecting(true);
    try {
      setWallet(await connectWallet());
      window.__lovableEvents?.track?.("project.wallet_connected", {});
    } catch (error) {
      toast.error(
        error instanceof NoWalletError
          ? "No Solana wallet was found in this browser. Install Phantom or Solflare, then try again."
          : "The wallet wasn't connected. Approve the request in your wallet to continue.",
      );
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    await disconnectWallet();
    setWallet(null);
    queryClient.removeQueries({ queryKey: ["wallet-balance"] });
  };

  return (
    <div className="route-enter relative min-h-screen bg-background text-foreground">
      <FlowField />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <SiteHeader />

      <main id="main" className="relative z-10">
        <section data-flow="hero" className="shell pb-12 pt-14 lg:pb-16 lg:pt-20">
          <p className="eyebrow arrive flex items-center gap-3">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />
            Token utility · Wallet
          </p>
          <h1 className="display text-hero mt-6 max-w-5xl">
            <span className="rise-line">Burn the token.</span>
            <span className="rise-line text-soft" style={{ "--i": 1 } as CSSProperties}>
              Upgrade your agents.
            </span>
          </h1>
          <p className="text-lede arrive mt-8 max-w-xl text-soft" style={{ "--i": 2 } as CSSProperties}>
            Connect your Solana wallet to see what you hold. Burning {number(BURN_PACK_TOKENS)}{" "}
            tokens gives {BURN_PACK_CREDITS} credits, which unlock higher tiers for your agents.
            Every burn is checked on Solana and counted here as it happens.
          </p>
        </section>

        <section className="shell border-t border-border py-10 lg:py-14" aria-labelledby="burned-live">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="burned-live" className="text-lg font-medium">
              Burned on ai18z
            </h2>
            <p className="flex items-center gap-2 text-xs text-quiet">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-signal motion-safe:animate-pulse" />
              Live · updates every {BURN_FEED_REFRESH_MS / 1000} seconds
            </p>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3" aria-live="polite">
            <Figure label="Tokens burned" value={totals.data ? number(totals.data.tokens) : "…"} />
            <Figure label="Burns" value={totals.data ? number(totals.data.burns) : "…"} />
            <Figure label="Credits given" value={totals.data ? number(totals.data.credits) : "…"} />
          </dl>
          {totals.isError ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              The burn count couldn’t be loaded. It will try again by itself.
            </p>
          ) : null}
        </section>

        <section className="shell grid gap-6 border-t border-border py-10 lg:grid-cols-2 lg:py-14">
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-lg font-medium">Your wallet</h2>
            {wallet ? (
              <>
                <p className="mt-3 font-mono text-xs break-all text-quiet" data-testid="wallet-address">
                  {wallet}
                </p>
                <dl className="mt-5 grid grid-cols-2 gap-4">
                  <Figure
                    label="ai18z tokens"
                    value={balance.data ? number(balance.data.tokens) : balance.isError ? "—" : "…"}
                  />
                  <Figure
                    label="SOL, for network fees"
                    value={
                      balance.data
                        ? balance.data.sol.toLocaleString("en", { maximumFractionDigits: 4 })
                        : balance.isError
                          ? "—"
                          : "…"
                    }
                  />
                </dl>
                {balance.isError ? (
                  <p role="alert" className="mt-3 text-sm text-destructive">
                    Solana couldn’t be reached for this balance. Try Refresh in a moment.
                  </p>
                ) : null}
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={balance.isFetching}
                    onClick={() => void balance.refetch()}
                  >
                    <RefreshCw />
                    {balance.isFetching ? "Reading…" : "Refresh"}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => void disconnect()}>
                    Disconnect
                  </Button>
                </div>
                <h3 className="mt-8 border-t border-border pt-6 font-medium">This wallet’s burns</h3>
                <BurnList burns={mine.data} empty="This wallet hasn’t burned for credits yet." />
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  Connecting only shows this page your wallet’s address. Nothing is moved or burned
                  until you approve a burn in your wallet.
                </p>
                <Button type="button" className="mt-5" disabled={connecting} onClick={() => void connect()}>
                  <Wallet />
                  {connecting ? "Waiting for your wallet…" : "Connect wallet"}
                </Button>
                <p className="mt-3 text-xs text-quiet">Works with Phantom and Solflare.</p>
              </>
            )}
          </div>

          {signedIn ? (
            <div>
              <BurnCard onWallet={setWallet} />
              <p className="mt-3 text-sm text-muted-foreground">
                Credits land on your ai18z account.{" "}
                <Link to="/credits" className="underline underline-offset-4 hover:text-foreground">
                  See your credits and what they unlock
                </Link>
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
              <h2 className="text-lg font-medium">Burn tokens for credits</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {number(BURN_PACK_TOKENS)} tokens burned gives {BURN_PACK_CREDITS} credits. Credits
                belong to an ai18z account, so sign in first: the burn is then tied to your account
                and can only be credited to you. Burned tokens are destroyed for good.
              </p>
              <p className="mt-3 font-mono text-xs break-all text-quiet">Token: {TOKEN_MINT}</p>
              {signedIn === false ? (
                <Button asChild className="mt-5" data-magnetic>
                  <Link to="/auth" onClick={() => rememberDestination("/wallet")}>
                    Sign in to burn <ArrowUpRight />
                  </Link>
                </Button>
              ) : null}
            </div>
          )}
        </section>

        <section className="shell border-t border-border py-10 lg:py-14" aria-labelledby="latest-burns">
          <h2 id="latest-burns" className="text-lg font-medium">
            Latest burns
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Each one links to its transaction on Solana, where anyone can check it.
          </p>
          <BurnList burns={recent.data} empty="No burns yet. The first one will show up here." withWallet />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-5">
      <dt className="text-xs text-quiet">{label}</dt>
      <dd className="mt-2 truncate text-2xl font-medium tabular-nums sm:text-3xl">{value}</dd>
    </div>
  );
}

function BurnList({
  burns,
  empty,
  withWallet = false,
}: {
  burns: PublicBurn[] | undefined;
  empty: string;
  withWallet?: boolean;
}) {
  if (!burns) return <p className="mt-4 text-sm text-muted-foreground">Loading…</p>;
  if (burns.length === 0) return <p className="mt-4 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="mt-4 grid gap-2">
      {burns.map((item) => (
        <li
          key={item.signature}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-5 py-3 text-sm"
        >
          <div className="min-w-0">
            <p>
              {number(item.tokens)} tokens burned
              {withWallet ? <span className="font-mono text-xs text-quiet"> · {shortAddress(item.wallet)}</span> : null}
            </p>
            <a
              href={`https://solscan.io/tx/${item.signature}`}
              target="_blank"
              rel="noopener"
              className="block truncate text-xs text-quiet underline-offset-4 hover:underline"
            >
              {when(item.createdAt)} · view on Solana
            </a>
          </div>
          <span className="shrink-0 font-medium tabular-nums">+{number(item.credits)} credits</span>
        </li>
      ))}
    </ul>
  );
}
