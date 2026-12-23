import { createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { z } from "zod";

import { SharedAgentChat } from "@/components/shared-agent-chat";
import { getSharedAgentName } from "@/lib/shared-agent.functions";
import { isShareId } from "@/lib/shared-agent-shared";

// The chat box an owner pastes into their own site: the same shared agent as /a/$shareId,
// sized to fill the frame it is shown in.
export const Route = createFileRoute("/embed/$shareId")({
  staticData: { sitemap: false },
  // `preview=1` is the owner trying the box in their settings; it isn't counted as a visit.
  validateSearch: z.object({ preview: z.number().optional().catch(undefined) }),
  loader: async ({ params }) => {
    if (!isShareId(params.shareId)) throw notFound();
    const { name, greeting, starters } = await getSharedAgentName({ data: { shareId: params.shareId } });
    if (!name) throw notFound();
    return { name, greeting, starters };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `Chat with ${loaderData.name} — ai18z` : "Shared agent — ai18z";
    const description = "An AI agent built on ai18z, ready to chat.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: EmbeddedAgentPage,
  notFoundComponent: () => (
    <EmbedMessage text="This agent isn't available. Its owner may have stopped sharing it." />
  ),
  errorComponent: ({ error }: ErrorComponentProps) => {
    console.error(error);
    return <EmbedMessage text="This agent couldn't be loaded. Try again in a moment." />;
  },
});

function EmbedMessage({ text }: { text: string }) {
  return (
    <div className="grid h-dvh place-items-center bg-background px-4 text-center text-sm text-muted-foreground">
      <p>{text}</p>
    </div>
  );
}

function EmbeddedAgentPage() {
  const { shareId } = Route.useParams();
  const { name, greeting, starters } = Route.useLoaderData();
  const { preview } = Route.useSearch();
  return <SharedAgentChat shareId={shareId} name={name} greeting={greeting} starters={starters} embedded countVisit={preview !== 1} />;
}
