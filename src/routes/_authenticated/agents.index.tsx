import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { History, MessageSquarePlus, SlidersHorizontal, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { AgentMark } from "@/components/chat/agent-mark";
import { AgentsMessage, AgentsShell, formatDay } from "@/components/agents/agents-shell";
import { ForkNote } from "@/components/community/fork-note";
import { Button } from "@/components/ui/button";
import { activityByAgent, agentActivityQuery, NO_ACTIVITY, totalActivity } from "@/lib/agent-stats";
import { agentsQuery } from "@/lib/agents";
import { myForksQuery, myListingsQuery } from "@/lib/community";
import { creditsQuery, tierOf, tiersQuery } from "@/lib/credits";
import { createThread, threadsQuery } from "@/lib/chat-queries";
import { RESPONSE_LENGTHS, TONES, threadsForAgent } from "@/lib/chat-shared";

const DESCRIPTION = "See the agents you've built on ai18z, open their conversations and change how they answer.";

export const Route = createFileRoute("/_authenticated/agents/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Your agents — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Your agents — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.fetchQuery({ ...agentsQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...threadsQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...agentActivityQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...creditsQuery, staleTime: 0 }),
      context.queryClient.ensureQueryData(tiersQuery),
      context.queryClient.fetchQuery({ ...myForksQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...myListingsQuery, staleTime: 0 }),
    ]);
  },
  component: AgentsDashboard,
  errorComponent: () => <AgentsMessage text="Your agents couldn't be loaded. Try again in a moment." />,
  notFoundComponent: () => <AgentsMessage text="This page doesn't exist." />,
});

function AgentsDashboard() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const { data: threads } = useSuspenseQuery(threadsQuery);
  const { data: activityRows } = useSuspenseQuery(agentActivityQuery);
  const { data: credits } = useSuspenseQuery(creditsQuery);
  const { data: tiers } = useSuspenseQuery(tiersQuery);
  const { data: forks } = useSuspenseQuery(myForksQuery);
  const { data: listings } = useSuspenseQuery(myListingsQuery);
  const activity = activityByAgent(agents, activityRows);
  const total = totalActivity(activity.values());

  const startChat = useMutation({
    mutationFn: (agentId: string) => createThread(agentId),
    onSuccess: async (threadId) => {
      await queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey });
      await navigate({ to: "/chat/$threadId", params: { threadId } });
    },
    onError: () => toast.error("A new conversation couldn't be started. Try again."),
  });

  return (
    <AgentsShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="display text-display-m mt-4">Your agents</h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground">
            Every agent you’ve built, the conversations it has had, and how it answers.{" "}
            {agents.length} of {credits.agentLimit} agents used.{" "}
            <Link to="/credits" className="underline underline-offset-4 hover:text-foreground">
              {credits.balance} credits
            </Link>
          </p>
        </div>
        <Button asChild data-magnetic>
          <Link to="/builder">
            <Wand2 />
            Build an agent
          </Link>
        </Button>
      </div>

      {agents.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-border bg-card p-8">
          <h2 className="text-xl font-medium">No agents yet</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Name one, write how it should help you, and it will show up here.
          </p>
          <Button asChild className="mt-6">
            <Link to="/builder">
              <Wand2 />
              Build your first agent
            </Link>
          </Button>
        </div>
      ) : (
        <>
        <section aria-labelledby="activity" className="mt-10">
          <h2 id="activity" className="text-lg font-medium">
            Activity
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Visitors are people who opened an agent’s public link or website chat box, counted once
            a day each. Your own chats are listed separately.
          </p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            <Stat label="Link visitors, last 7 days" value={total.linkVisitorsWeek} note={`${total.linkVisitorsTotal} in total`} />
            <Stat label="Visitor messages, last 7 days" value={total.linkMessagesWeek} note={`${total.linkMessagesTotal} in total`} />
            <Stat label="Messages in your chats" value={total.chatMessages} note="all time" />
          </dl>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-quiet">
                <tr className="border-b border-border">
                  <th scope="col" className="px-5 py-3 font-normal">Agent</th>
                  <th scope="col" className="px-3 py-3 text-right font-normal">Link visitors</th>
                  <th scope="col" className="px-3 py-3 text-right font-normal">Visitor messages</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">Your chat messages</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((agent) => {
                  const stats = activity.get(agent.id) ?? NO_ACTIVITY;
                  return (
                    <tr key={agent.id} className="border-b border-border last:border-0">
                      <th scope="row" className="max-w-[14rem] truncate px-5 py-3 font-medium">
                        {agent.name}
                        {agent.shareId ? null : (
                          <span className="ml-2 text-xs font-normal text-quiet">link off</span>
                        )}
                      </th>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {stats.linkVisitorsWeek}
                        <span className="text-quiet"> / {stats.linkVisitorsTotal}</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {stats.linkMessagesWeek}
                        <span className="text-quiet"> / {stats.linkMessagesTotal}</span>
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">{stats.chatMessages}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-quiet">Visitor columns show last 7 days / total.</p>
        </section>

        <ul className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => {
            const history = threadsForAgent(agent.id, agents, threads);
            const latest = history[0];
            const tone = TONES.find((item) => item.value === agent.tone)?.label;
            const length = RESPONSE_LENGTHS.find((item) => item.value === agent.responseLength)?.label;
            const fork = forks.find((item) => item.agentId === agent.id);
            const published = listings.some(
              (item) => item.agentId === agent.id && item.visibility !== "private",
            );
            return (
              <li
                key={agent.id}
                className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-6"
              >
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  <AgentMark className="size-10 shrink-0" />
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-medium">{agent.name}</h2>
                    <p className="eyebrow mt-1 truncate">
                      {tierOf(tiers, agent.tier).label} · {tone} · {length}
                    </p>
                  </div>
                </div>
                {fork ? <ForkNote fork={fork} className="mt-4" /> : null}
                <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-soft">
                  {agent.instructions || "No instructions yet. Add some in its settings."}
                </p>
                <p className="mt-4 text-xs text-quiet">
                  {history.length === 1 ? "1 conversation" : `${history.length} conversations`}
                  {latest ? ` · last active ${formatDay(latest.updatedAt)}` : ""}
                  {agent.shareId ? " · public link on" : ""}
                  {published ? " · in the Community" : ""}
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-6">
                  <Button
                    type="button"
                    size="sm"
                    disabled={startChat.isPending}
                    onClick={() => startChat.mutate(agent.id)}
                    aria-label={`New chat with ${agent.name}`}
                  >
                    <MessageSquarePlus />
                    New chat
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      to="/agents/$agentId"
                      params={{ agentId: agent.id }}
                      aria-label={`History of ${agent.name}`}
                    >
                      <History />
                      History
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      to="/agents/$agentId/settings"
                      params={{ agentId: agent.id }}
                      aria-label={`Settings for ${agent.name}`}
                    >
                      <SlidersHorizontal />
                      Settings
                    </Link>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        </>
      )}
    </AgentsShell>
  );
}

function Stat({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <dt className="text-xs text-quiet">{label}</dt>
      <dd className="mt-2 text-3xl font-medium tabular-nums">{value}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>
    </div>
  );
}
