import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { ChatWindow } from "@/components/chat/chat-window";
import { agentsQuery } from "@/lib/agents";
import { threadQuery } from "@/lib/chat-queries";
import { DEFAULT_AGENT_NAME, resolveAgent } from "@/lib/chat-shared";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Conversation — ai18z" },
      {
        name: "description",
        content: "Talk with your personal ai18z assistant and return to your saved conversation.",
      },
      { property: "og:title", content: "Conversation — ai18z" },
      {
        property: "og:description",
        content: "Talk with your personal ai18z assistant and return to your saved conversation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    if (!UUID.test(params.threadId)) throw notFound();
    // Always read the saved messages again, so a reopened conversation is complete.
    await context.queryClient.fetchQuery(threadQuery(params.threadId));
  },
  component: ThreadPage,
  errorComponent: () => (
    <Missing text="This conversation couldn't be loaded. Try again in a moment." />
  ),
  notFoundComponent: () => <Missing text="This conversation doesn't exist or was deleted." />,
});

function Missing({ text }: { text: string }) {
  return (
    <div className="m-auto px-6 text-center">
      <p className="text-muted-foreground">{text}</p>
      <Link to="/chat" className="link-rule mt-6">
        Open your conversations
      </Link>
    </div>
  );
}

function ThreadPage() {
  const { threadId } = Route.useParams();
  const { data } = useSuspenseQuery(threadQuery(threadId));
  // Keyed by conversation so messages never carry over when switching.
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const agent = resolveAgent(data.agentId, agents);
  const agentName = agent?.name ?? DEFAULT_AGENT_NAME;
  return (
    <ChatWindow
      key={threadId}
      threadId={threadId}
      agentName={agentName}
      agent={agent ?? null}
      initialMessages={data.messages}
    />
  );
}
