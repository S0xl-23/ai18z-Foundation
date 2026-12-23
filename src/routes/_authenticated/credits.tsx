import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AgentsMessage, AgentsShell, formatDay } from "@/components/agents/agents-shell";
import { BurnCard } from "@/components/credits/burn-card";
import { Button } from "@/components/ui/button";
import { agentsQuery } from "@/lib/agents";
import {
  NotEnoughCreditsError,
  burnsQuery,
  buyAgentSlots,
  creditsQuery,
  tierExtras,
  tiersQuery,
} from "@/lib/credits";

const DESCRIPTION = "Burn the ai18z token for credits, and spend them on higher tiers for your agents.";
const number = (value: number) => value.toLocaleString("en");

export const Route = createFileRoute("/_authenticated/credits")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Credits — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Credits — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.fetchQuery({ ...creditsQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...burnsQuery, staleTime: 0 }),
      context.queryClient.ensureQueryData(tiersQuery),
      context.queryClient.ensureQueryData(agentsQuery),
    ]);
  },
  component: CreditsPage,
  errorComponent: () => <AgentsMessage text="Your credits couldn't be loaded. Try again in a moment." />,
  notFoundComponent: () => <AgentsMessage text="This page doesn't exist." />,
});

function CreditsPage() {
  const queryClient = useQueryClient();
  const { data: credits } = useSuspenseQuery(creditsQuery);
  const { data: burns } = useSuspenseQuery(burnsQuery);
  const { data: tiers } = useSuspenseQuery(tiersQuery);
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const [confirmingRoom, setConfirmingRoom] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: creditsQuery.queryKey });

  const room = useMutation({
    mutationFn: buyAgentSlots,
    onSuccess: async () => {
      await refresh();
      toast.success(`Room for ${credits.slotPackAgents} more agents added`);
    },
    onError: (error) =>
      toast.error(
        error instanceof NotEnoughCreditsError
          ? "You don't have enough credits for this yet."
          : "That couldn't be bought. No credits were spent.",
      ),
    onSettled: () => setConfirmingRoom(false),
  });

  return (
    <AgentsShell>
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">Token utility</p>
        <h1 className="display text-display-m mt-4">Credits</h1>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">
          Burn the ai18z token to get credits, then spend them on higher tiers for your agents and
          room for more of them. Credits don’t expire.
        </p>

        <dl className="mt-8 grid gap-4 sm:grid-cols-3">
          <Figure label="Credits you can spend" value={number(credits.balance)} />
          <Figure label="Credits earned by burning" value={number(credits.earned)} />
          <Figure label="Agents" value={`${agents.length} of ${number(credits.agentLimit)}`} />
        </dl>

        <div className="mt-8">
          <BurnCard />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          See your wallet’s balance and every burn as it happens on the{" "}
          <Link to="/wallet" className="underline underline-offset-4 hover:text-foreground">
            Wallet page
          </Link>
          .
        </p>

        <section className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8" aria-labelledby="unlocks">
          <h2 id="unlocks" className="text-lg font-medium">
            What credits unlock
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            A tier belongs to one agent and stays with it. Pick the tier in that agent’s settings;
            moving up later costs only the difference.
          </p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="text-xs text-quiet">
                <tr className="border-b border-border">
                  <th scope="col" className="py-3 pr-3 font-normal">Tier</th>
                  <th scope="col" className="px-3 py-3 text-right font-normal">Credits</th>
                  <th scope="col" className="px-3 py-3 text-right font-normal">Visitor messages a day</th>
                  <th scope="col" className="px-3 py-3 text-right font-normal">Instructions</th>
                  <th scope="col" className="px-3 py-3 text-right font-normal">Knowledge</th>
                  <th scope="col" className="py-3 pl-3 font-normal">Also includes</th>
                </tr>
              </thead>
              <tbody>
                {tiers.map((tier) => (
                  <tr key={tier.tier} className="border-b border-border last:border-0">
                    <th scope="row" className="py-3 pr-3 font-medium">{tier.label}</th>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {tier.priceCredits === 0 ? "Free" : number(tier.priceCredits)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{number(tier.dailyMessages)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{number(tier.maxInstructions)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{number(tier.maxKnowledge)}</td>
                    <td className="py-3 pl-3 text-muted-foreground">{tierExtras(tier) || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-quiet">
            Instructions and knowledge are counted in characters. Advanced settings are suggested
            questions for visitors, a fixed reply language, and keeping the agent to one subject.
            Deeper thinking makes it reason longer before each answer.
          </p>

          <div className="mt-8 border-t border-border pt-6">
            <h3 className="font-medium">Room for more agents</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Your account can keep {number(credits.agentLimit)} agents. {credits.slotPackCredits}{" "}
              credits adds room for {credits.slotPackAgents} more.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              disabled={room.isPending || credits.balance < credits.slotPackCredits}
              onClick={() => (confirmingRoom ? room.mutate() : setConfirmingRoom(true))}
            >
              {confirmingRoom
                ? `Confirm: spend ${credits.slotPackCredits} credits`
                : `Add room for ${credits.slotPackAgents} agents`}
            </Button>
            {credits.balance < credits.slotPackCredits ? (
              <p className="mt-2 text-xs text-quiet">You need {credits.slotPackCredits} credits for this.</p>
            ) : null}
          </div>
        </section>

        <section className="mt-8" aria-labelledby="burn-history">
          <h2 id="burn-history" className="text-lg font-medium">
            Your burns
          </h2>
          {burns.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No burns yet.</p>
          ) : (
            <ul className="mt-4 grid gap-2">
              {burns.map((item) => (
                <li
                  key={item.signature}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p>
                      {number(item.tokens)} tokens burned · {formatDay(item.createdAt)}
                    </p>
                    <a
                      href={`https://solscan.io/tx/${item.signature}`}
                      target="_blank"
                      rel="noopener"
                      className="block truncate font-mono text-xs text-quiet underline-offset-4 hover:underline"
                    >
                      {item.signature}
                    </a>
                  </div>
                  <span className="shrink-0 font-medium tabular-nums">+{number(item.credits)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AgentsShell>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <dt className="text-xs text-quiet">{label}</dt>
      <dd className="mt-2 text-3xl font-medium tabular-nums">{value}</dd>
    </div>
  );
}
