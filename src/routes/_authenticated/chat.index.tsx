import { createFileRoute, redirect } from "@tanstack/react-router";

import { agentsQuery } from "@/lib/agents";
import { createThread, threadsQuery } from "@/lib/chat-queries";

// /chat always lands on a conversation: the most recent one, or a first one made here.
export const Route = createFileRoute("/_authenticated/chat/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Your conversations — ai18z" },
      {
        name: "description",
        content: "Open your saved ai18z conversations or start a new personal AI chat.",
      },
      { property: "og:title", content: "Your conversations — ai18z" },
      {
        property: "og:description",
        content: "Open your saved ai18z conversations or start a new personal AI chat.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const threads = await context.queryClient.fetchQuery({ ...threadsQuery, staleTime: 0 });
    const latest = threads[0];
    if (latest)
      throw redirect({ to: "/chat/$threadId", params: { threadId: latest.id }, replace: true });

    const agents = await context.queryClient.ensureQueryData(agentsQuery);
    const threadId = await createThread(agents[0]?.id ?? null);
    await context.queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey });
    throw redirect({ to: "/chat/$threadId", params: { threadId }, replace: true });
  },
  component: () => null,
  errorComponent: () => (
    <p className="m-auto px-6 text-center text-muted-foreground">
      A conversation couldn't be opened. Reload the page to try again.
    </p>
  ),
  notFoundComponent: () => null,
});
