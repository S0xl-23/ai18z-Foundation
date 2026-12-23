import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { Copy, GitFork, Settings2 } from "lucide-react";
import { toast } from "sonner";

import { formatDay } from "@/components/agents/agents-shell";
import { CommunityMessage, CommunityShell } from "@/components/community/community-shell";
import { AgentIcon, CreatorAvatar, ForkButton, LikeButton, useSignedIn } from "@/components/community/parts";
import { PreviewChat } from "@/components/community/preview-chat";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RESPONSE_LENGTHS, TONES, asResponseLength, asTone } from "@/lib/chat-shared";
import { listingQuery, type ListingDetail } from "@/lib/community";
import { getListingFace } from "@/lib/community.functions";
import { categoryLabel, changeLabels, communityAgentUrl, isUuid, visibilityLabel } from "@/lib/community-shared";

export const Route = createFileRoute("/community/agent/$listingId")({
  staticData: { sitemap: false },
  loader: async ({ params }) => {
    if (!isUuid(params.listingId)) throw notFound();
    // Only the name and description, for the page title. An unpublished agent has none here,
    // and its creator still reaches it below once the browser knows who they are.
    return { face: await getListingFace({ data: { id: params.listingId } }) };
  },
  head: ({ loaderData }) => {
    const face = loaderData?.face;
    const title = face ? `${face.name} — ai18z Community` : "Community agent — ai18z";
    const description = face?.description ?? "An AI agent published on ai18z.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(face ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: ListingPage,
  notFoundComponent: () => <CommunityMessage text="This agent isn't in the gallery." />,
  errorComponent: ({ error }: ErrorComponentProps) => {
    console.error(error);
    return <CommunityMessage text="This agent couldn't be loaded. Try again in a moment." />;
  },
});

function ListingPage() {
  const { listingId } = Route.useParams();
  const signedIn = useSignedIn();
  const listing = useQuery(listingQuery(listingId));

  if (listing.isError) return <CommunityMessage text="This agent couldn't be loaded. Try again in a moment." />;
  if (listing.isSuccess && !listing.data) {
    return (
      <CommunityMessage text="This agent is no longer available. Its creator may have unpublished or deleted it." />
    );
  }
  if (!listing.data) {
    return (
      <CommunityShell tab={null}>
        <section className="shell py-14" aria-busy="true" aria-label="Loading agent">
          <Skeleton className="size-14 rounded-xl" />
          <Skeleton className="mt-6 h-10 w-72 max-w-full" />
          <Skeleton className="mt-4 h-4 w-96 max-w-full" />
          <Skeleton className="mt-10 h-72 w-full max-w-2xl rounded-2xl" />
        </section>
      </CommunityShell>
    );
  }
  return <ListingView listing={listing.data} signedIn={signedIn} />;
}

function ListingView({ listing, signedIn }: { listing: ListingDetail; signedIn: boolean | null }) {
  const { config } = listing;
  const tone = TONES.find((item) => item.value === asTone(config.tone))?.label ?? "";
  const length =
    RESPONSE_LENGTHS.find((item) => item.value === asResponseLength(config.response_length))?.label ?? "";
  const link = communityAgentUrl(listing.id);
  const live = listing.visibility !== "private";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("It couldn't be copied. Select the address and copy it by hand.");
    }
  };

  return (
    <CommunityShell tab={null}>
      <section className="shell pb-10 pt-14">
        {listing.isOwner ? (
          <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4">
            <p className="min-w-0 text-sm text-muted-foreground">
              This is your agent. Status: <span className="text-foreground">{visibilityLabel(listing.visibility)}</span>
              {live ? "." : ". Only you can see this page."}
            </p>
            <Button asChild size="sm" variant="outline">
              {listing.sourceAgentId ? (
                <Link to="/agents/$agentId/publish" params={{ agentId: listing.sourceAgentId }}>
                  <Settings2 />
                  Manage
                </Link>
              ) : (
                <Link to="/community/mine">
                  <Settings2 />
                  Manage
                </Link>
              )}
            </Button>
          </div>
        ) : null}

        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
          <AgentIcon icon={listing.icon} className="size-14 [&_svg]:size-6" />
          <div className="min-w-0">
            <p className="eyebrow truncate">
              {categoryLabel(listing.category)} · v{listing.version}
            </p>
            <h1 className="display text-display-m mt-2 break-words">{listing.name}</h1>
          </div>
        </div>
        <Link
          to="/creators/$username"
          params={{ username: listing.creator }}
          className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <CreatorAvatar username={listing.creator} />
          Published by <span className="text-foreground">@{listing.creator}</span>
        </Link>
        <p className="text-lede mt-6 max-w-2xl whitespace-pre-wrap break-words text-soft">{listing.description}</p>
        {listing.tags.length > 0 ? (
          <ul aria-label="Tags" className="mt-5 flex flex-wrap gap-1.5">
            {listing.tags.map((tag) => (
              <li key={tag} className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
                {tag}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {live ? <ForkButton listing={listing} signedIn={signedIn} size="default" /> : null}
          <LikeButton listing={listing} signedIn={signedIn} />
          <span className="inline-flex items-center gap-1.5 text-sm tabular-nums text-muted-foreground">
            <GitFork className="size-4" aria-hidden="true" />
            {listing.forks} {listing.forks === 1 ? "fork" : "forks"}
          </span>
          {live ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => void copyLink()}>
              <Copy />
              Copy link
            </Button>
          ) : null}
        </div>
        <p className="mt-4 text-xs text-quiet">
          Published {formatDay(listing.publishedAt)} · updated {formatDay(listing.updatedAt)}
        </p>
      </section>

      <div className="shell grid gap-10 border-t border-border py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="grid min-w-0 gap-10">
          <section aria-labelledby="config-heading">
            <h2 id="config-heading" className="display text-heading-l">
              What you get when you fork it
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Your own separate copy with these settings. You can change all of it, and later
              versions of the original never overwrite your copy.
            </p>
            <dl className="mt-6 grid gap-4 rounded-2xl border border-border bg-card p-6 text-sm">
              <Row label="Tone" value={tone} />
              <Row label="Response length" value={length} />
              {config.reply_language ? <Row label="Reply language" value={config.reply_language} /> : null}
              {config.focus ? <Row label="Stays on" value={config.focus} /> : null}
              {config.greeting ? <Row label="Opening message" value={config.greeting} /> : null}
              {config.starters.length > 0 ? (
                <Row label="Suggested questions" value={config.starters.join(" · ")} />
              ) : null}
              <Row
                label="Knowledge"
                value={
                  config.knowledge
                    ? `Included, ${config.knowledge.length.toLocaleString("en")} characters`
                    : "Not shared by the creator"
                }
              />
              <div className="grid gap-2">
                <dt className="text-xs text-quiet">Instructions</dt>
                <dd className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-background p-4 leading-relaxed text-soft">
                  {config.instructions || "This agent has no written instructions."}
                </dd>
              </div>
              {config.knowledge ? (
                <details>
                  <summary className="cursor-pointer text-sm underline underline-offset-4">
                    Read the shared knowledge
                  </summary>
                  <p className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-background p-4 leading-relaxed text-soft">
                    {config.knowledge}
                  </p>
                </details>
              ) : null}
            </dl>
          </section>

          <section aria-labelledby="versions-heading">
            <h2 id="versions-heading" className="display text-heading-l">
              Version history
            </h2>
            <ol className="mt-6 grid gap-3">
              {listing.versions.map((item) => {
                const changed = changeLabels(item.changes);
                return (
                  <li key={item.version} className="rounded-2xl border border-border bg-card p-5">
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-mono text-sm">v{item.version}</span>
                      {item.version === listing.version ? (
                        <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                          Current
                        </span>
                      ) : null}
                      <span className="text-xs text-quiet">{formatDay(item.createdAt)}</span>
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-soft">
                      {item.notes || "No release notes."}
                    </p>
                    {changed.length > 0 ? (
                      <p className="mt-2 text-xs text-muted-foreground">Changed: {changed.join(", ")}</p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {live ? (
          <section aria-labelledby="preview-heading" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
            <h2 id="preview-heading" className="display text-heading-l">
              Try it
            </h2>
            <p className="mb-5 mt-2 text-sm text-muted-foreground">
              See how {listing.name} answers before you fork it.
            </p>
            <PreviewChat
              listingId={listing.id}
              name={listing.name}
              greeting={config.greeting}
              starters={config.starters}
            />
          </section>
        ) : null}
      </div>
    </CommunityShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-xs text-quiet sm:pt-0.5">{label}</dt>
      <dd className="whitespace-pre-wrap break-words">{value}</dd>
    </div>
  );
}
