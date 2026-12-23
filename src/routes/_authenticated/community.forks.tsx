import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { SlidersHorizontal } from "lucide-react";

import { formatDay } from "@/components/agents/agents-shell";
import { AgentMark } from "@/components/chat/agent-mark";
import { CommunityMessage, CommunityShell } from "@/components/community/community-shell";
import { ForkNote } from "@/components/community/fork-note";
import { Button } from "@/components/ui/button";
import { agentsQuery } from "@/lib/agents";
import { myForksQuery } from "@/lib/community";

const DESCRIPTION = "The agents you've forked from the ai18z Community. Each is your own copy to change.";

export const Route = createFileRoute("/_authenticated/community/forks")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "My forks — ai18z Community" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "My forks — ai18z Community" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.fetchQuery({ ...myForksQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...agentsQuery, staleTime: 0 }),
    ]);
  },
  component: ForksPage,
  errorComponent: () => <CommunityMessage tab="forks" text="Your forks couldn't be loaded. Try again in a moment." />,
  notFoundComponent: () => <CommunityMessage tab="forks" text="This page doesn't exist." />,
});

function ForksPage() {
  const { data: forks } = useSuspenseQuery(myForksQuery);
  const { data: agents } = useSuspenseQuery(agentsQuery);

  return (
    <CommunityShell tab="forks">
      <section className="shell pb-10 pt-14">
        <p className="eyebrow">Community</p>
        <h1 className="display text-display-m mt-4">My forks</h1>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">
          Agents you copied from the gallery. Each one is yours: changing it never touches the
          original, and updates to the original never change your copy.
        </p>
      </section>
      <section className="shell border-t border-border py-10" aria-label="Forked agents">
        {forks.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-8">
            <h2 className="text-xl font-medium">No forks yet</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Find an agent you like in the gallery and choose Fork agent to get your own copy.
            </p>
            <Button asChild className="mt-6">
              <Link to="/community">Browse the gallery</Link>
            </Button>
          </div>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {forks.map((fork) => {
              const agent = agents.find((item) => item.id === fork.agentId);
              if (!agent) return null;
              return (
                <li key={fork.agentId} className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-6">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                    <AgentMark className="size-10 shrink-0" />
                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-medium">{agent.name}</h2>
                      <p className="mt-1 text-xs text-quiet">Forked {formatDay(fork.createdAt)}</p>
                    </div>
                  </div>
                  <ForkNote fork={fork} className="mt-4" />
                  <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-soft">
                    {agent.instructions || "No instructions yet."}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-6">
                    <Button asChild size="sm">
                      <Link
                        to="/agents/$agentId/settings"
                        params={{ agentId: agent.id }}
                        aria-label={`Customize ${agent.name}`}
                      >
                        <SlidersHorizontal />
                        Customize
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/agents/$agentId" params={{ agentId: agent.id }} aria-label={`History of ${agent.name}`}>
                        History
                      </Link>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </CommunityShell>
  );
}
