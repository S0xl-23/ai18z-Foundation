import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, MessageSquarePlus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AgentsMessage, AgentsShell, formatDay } from "@/components/agents/agents-shell";
import { Button } from "@/components/ui/button";
import { agentsQuery } from "@/lib/agents";
import { createThread, deleteThread, threadsQuery } from "@/lib/chat-queries";
import { threadsForAgent } from "@/lib/chat-shared";

const DESCRIPTION = "Every conversation you've had with this ai18z agent, ready to reopen.";

export const Route = createFileRoute("/_authenticated/agents/$agentId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Agent history — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Agent history — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    const [agents] = await Promise.all([
      context.queryClient.fetchQuery({ ...agentsQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...threadsQuery, staleTime: 0 }),
    ]);
    if (!agents.some((agent) => agent.id === params.agentId)) throw notFound();
  },
  component: AgentHistory,
  errorComponent: () => <AgentsMessage text="This agent couldn't be loaded. Try again in a moment." />,
  notFoundComponent: () => <AgentsMessage text="This agent doesn't exist or was deleted." />,
});

function AgentHistory() {
  const { agentId } = Route.useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const { data: threads } = useSuspenseQuery(threadsQuery);
  const [confirming, setConfirming] = useState<string | null>(null);
  const agent = agents.find((item) => item.id === agentId);

  const startChat = useMutation({
    mutationFn: () => createThread(agentId),
    onSuccess: async (threadId) => {
      await queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey });
      await navigate({ to: "/chat/$threadId", params: { threadId } });
    },
    onError: () => toast.error("A new conversation couldn't be started. Try again."),
  });

  const remove = useMutation({
    mutationFn: deleteThread,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey });
      setConfirming(null);
      toast.success("Conversation deleted");
    },
    onError: () => toast.error("The conversation couldn't be deleted. Try again."),
  });

  // Deleted in another tab or a moment ago: the list refetch shows the missing-agent page next.
  if (!agent) return <AgentsMessage text="This agent doesn't exist or was deleted." />;
  const history = threadsForAgent(agent.id, agents, threads);

  return (
    <AgentsShell>
      <Button asChild variant="ghost" className="-ml-3">
        <Link to="/agents">
          <ArrowLeft />
          Your agents
        </Link>
      </Button>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Conversation history</p>
          <h1 className="display text-display-m mt-4 break-words">{agent.name}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {history.length === 1 ? "1 conversation" : `${history.length} conversations`} with this
            agent. It remembers the recent ones when it answers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/agents/$agentId/settings" params={{ agentId: agent.id }}>
              <SlidersHorizontal />
              Settings
            </Link>
          </Button>
          <Button type="button" disabled={startChat.isPending} onClick={() => startChat.mutate()}>
            <MessageSquarePlus />
            New conversation
          </Button>
        </div>
      </div>

      {history.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground">
          No conversations yet. Start one and it will be saved here.
        </p>
      ) : (
        <ul className="mt-10 rounded-2xl border border-border bg-card">
          {history.map((thread) => (
            <li
              key={thread.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-5 py-4 last:border-b-0"
            >
              <Link
                to="/chat/$threadId"
                params={{ threadId: thread.id }}
                className="min-w-0 rounded-md underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <span className="block truncate font-medium">{thread.title}</span>
                <span className="block text-xs text-quiet">
                  Last message {formatDay(thread.updatedAt)}
                </span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={confirming === thread.id ? "text-destructive hover:text-destructive" : ""}
                disabled={remove.isPending}
                aria-label={
                  confirming === thread.id
                    ? `Confirm deleting ${thread.title}`
                    : `Delete ${thread.title}`
                }
                onClick={() =>
                  confirming === thread.id ? remove.mutate(thread.id) : setConfirming(thread.id)
                }
              >
                <Trash2 />
                {confirming === thread.id ? "Confirm" : null}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </AgentsShell>
  );
}
