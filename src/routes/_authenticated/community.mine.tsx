import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ExternalLink, EyeOff, GitFork, Heart, Settings2, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { formatDay } from "@/components/agents/agents-shell";
import { CommunityMessage, CommunityShell } from "@/components/community/community-shell";
import { CreatorProfileForm } from "@/components/community/creator-profile-form";
import { AgentIcon } from "@/components/community/parts";
import { Button } from "@/components/ui/button";
import {
  deleteListing,
  myCreatorProfileQuery,
  myListingsQuery,
  setListingVisibility,
  type MyListing,
} from "@/lib/community";
import { categoryLabel, visibilityLabel } from "@/lib/community-shared";

const DESCRIPTION = "The agents you've published to the ai18z Community, and your public creator profile.";

export const Route = createFileRoute("/_authenticated/community/mine")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "My published agents — ai18z Community" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "My published agents — ai18z Community" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.fetchQuery({ ...myCreatorProfileQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...myListingsQuery, staleTime: 0 }),
    ]);
  },
  component: MinePage,
  errorComponent: () => (
    <CommunityMessage tab="mine" text="Your published agents couldn't be loaded. Try again in a moment." />
  ),
  notFoundComponent: () => <CommunityMessage tab="mine" text="This page doesn't exist." />,
});

function MinePage() {
  const { data: profile } = useSuspenseQuery(myCreatorProfileQuery);
  const { data: listings } = useSuspenseQuery(myListingsQuery);

  return (
    <CommunityShell tab="mine">
      <section className="shell pb-10 pt-14">
        <p className="eyebrow">Community</p>
        <h1 className="display text-display-m mt-4">My published agents</h1>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">
          What you’ve shared with the gallery. To publish another, open an agent’s settings and
          choose Publish to Community.
        </p>
        <Button asChild className="mt-6">
          <Link to="/agents">
            <Upload />
            Choose an agent to publish
          </Link>
        </Button>
      </section>

      <div className="shell grid gap-10 border-t border-border py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <section aria-labelledby="mine-heading" className="min-w-0">
          <h2 id="mine-heading" className="display text-heading-l">
            Published
          </h2>
          {listings.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-border bg-card p-8">
              <h3 className="text-xl font-medium">Nothing published yet</h3>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Publishing shares an agent’s instructions and settings so others can fork it. Your
                conversations stay private.
              </p>
            </div>
          ) : (
            <ul className="mt-6 grid gap-4">
              {listings.map((listing) => (
                <ListingRow key={listing.id} listing={listing} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="profile-heading" className="min-w-0">
          <h2 id="profile-heading" className="display text-heading-l">
            Creator profile
          </h2>
          <p className="mb-5 mt-2 text-sm text-muted-foreground">
            {profile ? (
              <>
                Public at{" "}
                <Link
                  to="/creators/$username"
                  params={{ username: profile.username }}
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  @{profile.username}
                </Link>
                .
              </>
            ) : (
              "You need one before you can publish."
            )}
          </p>
          <div className="rounded-2xl border border-border bg-card p-6">
            <CreatorProfileForm key={profile?.username ?? "new"} profile={profile} />
          </div>
        </section>
      </div>
    </CommunityShell>
  );
}

function ListingRow({ listing }: { listing: MyListing }) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<"unpublish" | "delete" | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["community"] });
  const hidden = listing.visibility === "private";

  const visibility = useMutation({
    mutationFn: (next: "public" | "private") => setListingVisibility(listing.id, next),
    onSuccess: async (_, next) => {
      await refresh();
      toast.success(next === "private" ? `${listing.name} is unpublished` : `${listing.name} is back in the gallery`);
    },
    onError: () => toast.error("That couldn't be changed. Try again."),
    onSettled: () => setConfirming(null),
  });
  const remove = useMutation({
    mutationFn: () => deleteListing(listing.id),
    onSuccess: async () => {
      await refresh();
      toast.success(`${listing.name} was deleted from the Community. Your own agent is untouched.`);
    },
    onError: () => toast.error("It couldn't be deleted. Try again."),
    onSettled: () => setConfirming(null),
  });
  const busy = visibility.isPending || remove.isPending;

  return (
    <li className="rounded-2xl border border-border bg-card p-6">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <AgentIcon icon={listing.icon} />
        <div className="min-w-0">
          <h3 className="truncate text-xl font-medium">{listing.name}</h3>
          <p className="eyebrow mt-1 truncate">
            {visibilityLabel(listing.visibility)} · v{listing.version} · {categoryLabel(listing.category)}
          </p>
        </div>
      </div>
      <p className="mt-4 line-clamp-2 text-sm text-soft">{listing.description}</p>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Heart className="size-4" aria-hidden="true" />
          {listing.likes} {listing.likes === 1 ? "like" : "likes"}
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <GitFork className="size-4" aria-hidden="true" />
          {listing.forks} {listing.forks === 1 ? "fork" : "forks"}
        </span>
        <span className="text-xs text-quiet">Updated {formatDay(listing.updatedAt)}</span>
      </p>
      {listing.agentId ? null : (
        <p className="mt-3 text-xs text-muted-foreground">
          The agent this came from was deleted, so it can’t get new versions.
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link to="/community/agent/$listingId" params={{ listingId: listing.id }} aria-label={`View ${listing.name}`}>
            <ExternalLink />
            View
          </Link>
        </Button>
        {listing.agentId ? (
          <Button asChild size="sm" variant="outline">
            <Link
              to="/agents/$agentId/publish"
              params={{ agentId: listing.agentId }}
              aria-label={`Edit or update ${listing.name}`}
            >
              <Settings2 />
              Edit or update
            </Link>
          </Button>
        ) : null}
        {hidden ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            aria-label={`Publish ${listing.name} again`}
            onClick={() => visibility.mutate("public")}
          >
            <Upload />
            Publish again
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            aria-label={confirming === "unpublish" ? `Confirm unpublishing ${listing.name}` : `Unpublish ${listing.name}`}
            onClick={() => (confirming === "unpublish" ? visibility.mutate("private") : setConfirming("unpublish"))}
          >
            <EyeOff />
            {confirming === "unpublish" ? "Confirm unpublish" : "Unpublish"}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="text-destructive hover:text-destructive"
          disabled={busy}
          aria-label={confirming === "delete" ? `Confirm deleting ${listing.name}` : `Delete ${listing.name} from Community`}
          onClick={() => (confirming === "delete" ? remove.mutate() : setConfirming("delete"))}
        >
          <Trash2 />
          {confirming === "delete" ? "Confirm delete" : "Delete"}
        </Button>
      </div>
      {confirming === "delete" ? (
        <p className="mt-3 text-xs text-muted-foreground">
          This removes it from the gallery with its versions and likes. Copies people already forked
          stay theirs, and your own agent is not deleted.
        </p>
      ) : null}
    </li>
  );
}
