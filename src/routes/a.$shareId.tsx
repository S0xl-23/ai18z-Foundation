import { createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";

import { SharedAgentChat } from "@/components/shared-agent-chat";
import { Button } from "@/components/ui/button";
import { getSharedAgentName } from "@/lib/shared-agent.functions";
import { AGENT_SITE_ORIGIN, isShareId } from "@/lib/shared-agent-shared";

export const Route = createFileRoute("/a/$shareId")({
  staticData: { sitemap: false },
  loader: async ({ params }) => {
    if (!isShareId(params.shareId)) throw notFound();
    const { name, greeting, starters } = await getSharedAgentName({ data: { shareId: params.shareId } });
    if (!name) throw notFound();
    return { name, greeting, starters };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `Chat with ${loaderData.name} — ai18z` : "Shared agent — ai18z";
    const description = loaderData
      ? `${loaderData.name} is an AI agent built on ai18z. Ask it anything, no account needed.`
      : "An AI agent built on ai18z.";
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
  component: SharedAgentPage,
  notFoundComponent: () => (
    <Unavailable text="This agent isn't available. Its owner may have stopped sharing it." />
  ),
  errorComponent: ({ error }: ErrorComponentProps) => {
    console.error(error);
    return <Unavailable text="This agent couldn't be loaded. Try again in a moment." />;
  },
});

function Unavailable({ text }: { text: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-6 text-center text-foreground">
      <div>
        <p className="text-muted-foreground">{text}</p>
        <Button asChild className="mt-6">
          <a href={AGENT_SITE_ORIGIN}>Go to ai18z</a>
        </Button>
      </div>
    </div>
  );
}

function SharedAgentPage() {
  const { shareId } = Route.useParams();
  const { name, greeting, starters } = Route.useLoaderData();
  return <SharedAgentChat shareId={shareId} name={name} greeting={greeting} starters={starters} />;
}
