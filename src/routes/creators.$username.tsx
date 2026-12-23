import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { formatDay } from "@/components/agents/agents-shell";
import { CommunityMessage, CommunityShell } from "@/components/community/community-shell";
import { AgentCard, CardSkeletons, CreatorAvatar, useSignedIn } from "@/components/community/parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { creatorQuery, galleryQuery } from "@/lib/community";

export const Route = createFileRoute("/creators/$username")({
  staticData: { sitemap: false },
  head: ({ params }) => {
    const title = `@${params.username} — ai18z creator`;
    const description = `AI agents published on ai18z by @${params.username}. Preview them and fork your own copy.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: CreatorPage,
});

function CreatorPage() {
  const { username } = Route.useParams();
  const handle = username.toLowerCase();
  const signedIn = useSignedIn();
  const creator = useQuery(creatorQuery(handle));
  const agents = useInfiniteQuery({
    ...galleryQuery({ q: "", category: "", sort: "popular", creator: handle }),
    enabled: Boolean(creator.data),
  });
  const listings = agents.data?.pages.flat() ?? [];

  if (creator.isError) return <CommunityMessage text="This creator couldn't be loaded. Try again in a moment." />;
  if (creator.isSuccess && !creator.data) {
    return <CommunityMessage text="There's no creator with this username." />;
  }

  return (
    <CommunityShell tab={null}>
      <section className="shell pb-10 pt-14">
        {creator.data ? (
          <>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
              <CreatorAvatar username={creator.data.username} className="size-16 text-2xl" />
              <div className="min-w-0">
                <p className="eyebrow">Creator</p>
                <h1 className="display text-display-m mt-2 break-words">@{creator.data.username}</h1>
              </div>
            </div>
            {creator.data.bio ? (
              <p className="mt-6 max-w-2xl whitespace-pre-wrap break-words text-soft">{creator.data.bio}</p>
            ) : null}
            <dl className="mt-8 grid max-w-2xl grid-cols-2 gap-4 sm:grid-cols-4">
              <Figure label="Published agents" value={String(creator.data.agents)} />
              <Figure label="Total forks" value={String(creator.data.forks)} />
              <Figure label="Total likes" value={String(creator.data.likes)} />
              <Figure label="Joined" value={formatDay(creator.data.joined)} small />
            </dl>
          </>
        ) : (
          <div aria-busy="true" aria-label="Loading creator">
            <Skeleton className="size-16 rounded-full" />
            <Skeleton className="mt-6 h-10 w-64" />
            <Skeleton className="mt-4 h-4 w-96 max-w-full" />
          </div>
        )}
      </section>

      <section className="shell border-t border-border py-10" aria-labelledby="creator-agents">
        <h2 id="creator-agents" className="display text-heading-l">
          Published agents
        </h2>
        <div className="mt-6">
          {!creator.data || agents.isPending ? (
            <CardSkeletons count={3} />
          ) : agents.isError ? (
            <p role="alert" className="text-muted-foreground">
              These agents couldn’t be loaded. Try again in a moment.
            </p>
          ) : listings.length === 0 ? (
            <p className="text-muted-foreground">@{creator.data.username} hasn’t published an agent yet.</p>
          ) : (
            <>
              <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {listings.map((listing) => (
                  <AgentCard key={listing.id} listing={listing} signedIn={signedIn} />
                ))}
              </ul>
              {agents.hasNextPage ? (
                <div className="mt-8 flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={agents.isFetchingNextPage}
                    onClick={() => void agents.fetchNextPage()}
                  >
                    {agents.isFetchingNextPage ? "Loading…" : "Load more agents"}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>
    </CommunityShell>
  );
}

function Figure({ label, value, small = false }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <dt className="text-xs text-quiet">{label}</dt>
      <dd className={small ? "mt-2 text-base font-medium" : "mt-2 text-2xl font-medium tabular-nums"}>{value}</dd>
    </div>
  );
}
