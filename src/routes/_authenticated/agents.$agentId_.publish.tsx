import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, EyeOff, Trash2, Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AgentsMessage, AgentsShell, formatDay } from "@/components/agents/agents-shell";
import { CreatorProfileForm } from "@/components/community/creator-profile-form";
import { AgentIcon } from "@/components/community/parts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { agentsQuery, type Agent } from "@/lib/agents";
import {
  communityErrorMessage,
  deleteListing,
  listingQuery,
  myCreatorProfileQuery,
  myListingsQuery,
  publishAgent,
  setListingVisibility,
  updateListing,
  type ListingDraft,
  type MyListing,
} from "@/lib/community";
import {
  CATEGORIES,
  FIRST_VERSION,
  ICONS,
  MAX_LISTING_DESCRIPTION,
  MAX_LISTING_NAME,
  MAX_RELEASE_NOTES,
  MAX_TAGS,
  VISIBILITIES,
  changeLabels,
  cleanTags,
  nextVersion,
  visibilityLabel,
} from "@/lib/community-shared";
import { cn } from "@/lib/utils";

const DESCRIPTION = "Publish this ai18z agent to the Community gallery so others can preview and fork it.";

export const Route = createFileRoute("/_authenticated/agents/$agentId_/publish")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Publish to Community — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Publish to Community — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    const [agents] = await Promise.all([
      context.queryClient.fetchQuery({ ...agentsQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...myCreatorProfileQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...myListingsQuery, staleTime: 0 }),
    ]);
    if (!agents.some((agent) => agent.id === params.agentId)) throw notFound();
  },
  component: PublishPage,
  errorComponent: () => <AgentsMessage text="This page couldn't be loaded. Try again in a moment." />,
  notFoundComponent: () => <AgentsMessage text="This agent doesn't exist or was deleted." />,
});

function PublishPage() {
  const { agentId } = Route.useParams();
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const { data: profile } = useSuspenseQuery(myCreatorProfileQuery);
  const { data: listings } = useSuspenseQuery(myListingsQuery);
  const agent = agents.find((item) => item.id === agentId);
  const listing = listings.find((item) => item.agentId === agentId) ?? null;
  if (!agent) return <AgentsMessage text="This agent doesn't exist or was deleted." />;

  return (
    <AgentsShell>
      <div className="mx-auto max-w-2xl">
        <Button asChild variant="ghost" className="-ml-3">
          <Link to="/agents/$agentId/settings" params={{ agentId: agent.id }}>
            <ArrowLeft />
            {agent.name} settings
          </Link>
        </Button>
        <p className="eyebrow mt-4">Community</p>
        <h1 className="display text-display-m mt-4 break-words">
          {listing ? `${listing.name} in the Community` : `Publish ${agent.name}`}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {listing
            ? `Status: ${visibilityLabel(listing.visibility)} · version ${listing.version}.`
            : "Share this agent in the gallery so others can try it and fork their own copy."}
        </p>

        {profile ? null : (
          <section className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8" aria-labelledby="creator-first">
            <h2 id="creator-first" className="text-lg font-medium">
              First, choose your creator username
            </h2>
            <p className="mb-5 mt-2 text-sm text-muted-foreground">
              Published agents show a username you pick here, never your email.
            </p>
            <CreatorProfileForm profile={null} />
          </section>
        )}

        {profile ? (
          // Keyed so a new version starts from the listing as it now is.
          <PublishForm key={`${listing?.id ?? "new"}:${listing?.version ?? ""}`} agent={agent} listing={listing} />
        ) : null}
        {listing ? <Manage listing={listing} /> : null}
      </div>
    </AgentsShell>
  );
}

function PublishForm({ agent, listing }: { agent: Agent; listing: MyListing | null }) {
  const queryClient = useQueryClient();
  const hidden = listing?.visibility === "private";
  const [details, setDetails] = useState({
    name: listing?.name ?? agent.name,
    description: listing?.description ?? "",
    category: listing?.category ?? "",
    icon: listing?.icon ?? "star",
    tags: (listing?.tags ?? []).join(", "),
    visibility: listing && !hidden ? listing.visibility : "public",
  });
  const [version, setVersion] = useState(listing ? nextVersion(listing.version) : FIRST_VERSION);
  const [notes, setNotes] = useState(listing ? "" : "Initial release");
  const [shareKnowledge, setShareKnowledge] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const draft = (): ListingDraft => ({ ...details, tags: cleanTags(details.tags) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["community"] });

  const publish = useMutation({
    mutationFn: () => publishAgent(agent.id, draft(), { version, notes, shareKnowledge }),
    onSuccess: async () => {
      window.__lovableEvents?.track?.("project.agent_published", {});
      await refresh();
      toast.success(listing ? `Version ${version.trim()} is published` : `${details.name.trim()} is published`);
    },
    onError: (error) => toast.error(communityErrorMessage(error, "It couldn't be published. Try again.")),
  });
  const saveDetails = useMutation({
    mutationFn: () => updateListing(listing?.id ?? "", draft(), { withVisibility: !hidden }),
    onSuccess: async () => {
      await refresh();
      toast.success("Listing details saved");
    },
    onError: (error) => toast.error(communityErrorMessage(error, "The details couldn't be saved. Try again.")),
  });
  const busy = publish.isPending || saveDetails.isPending;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (confirmed) publish.mutate();
  };
  const shared = [
    "Its instructions, tone and response length",
    "Its opening message and advanced settings, if it has any",
    shareKnowledge ? "Its knowledge" : null,
    "The name, description, category and tags you write here",
  ].filter((item): item is string => item !== null);

  return (
    <form onSubmit={handleSubmit} className="mt-8 grid gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
      <h2 className="text-lg font-medium">{listing ? "Listing details" : "How it appears in the gallery"}</h2>
      <div className="grid gap-1.5">
        <Label htmlFor="listing-name">Public name</Label>
        <Input
          id="listing-name"
          value={details.name}
          maxLength={MAX_LISTING_NAME}
          onChange={(event) => setDetails({ ...details, name: event.target.value })}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="listing-description">Description</Label>
        <Textarea
          id="listing-description"
          rows={3}
          value={details.description}
          maxLength={MAX_LISTING_DESCRIPTION}
          placeholder="What it helps with, and who it's for."
          onChange={(event) => setDetails({ ...details, description: event.target.value })}
        />
        <p className="text-xs text-muted-foreground">
          {details.description.length} / {MAX_LISTING_DESCRIPTION}
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label id="listing-category-label">Category</Label>
          <Select value={details.category} onValueChange={(category) => setDetails({ ...details, category })}>
            <SelectTrigger aria-labelledby="listing-category-label">
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hidden ? null : (
          <div className="grid gap-1.5">
            <Label id="listing-visibility-label">Visibility</Label>
            <Select value={details.visibility} onValueChange={(visibility) => setDetails({ ...details, visibility })}>
              <SelectTrigger aria-labelledby="listing-visibility-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VISIBILITIES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}: {item.hint.toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="grid gap-1.5">
        <span id="listing-icon-label" className="text-sm font-medium">
          Picture
        </span>
        <div role="radiogroup" aria-labelledby="listing-icon-label" className="flex flex-wrap gap-2">
          {ICONS.map((icon) => (
            <button
              key={icon}
              type="button"
              role="radio"
              aria-checked={details.icon === icon}
              aria-label={icon}
              onClick={() => setDetails({ ...details, icon })}
              className={cn(
                "rounded-xl border p-0.5 transition-colors focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
                details.icon === icon ? "border-primary" : "border-transparent hover:border-rule-bright",
              )}
            >
              <AgentIcon icon={icon} className="size-10" />
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="listing-tags">Tags</Label>
        <Input
          id="listing-tags"
          value={details.tags}
          placeholder="support, faq, onboarding"
          onChange={(event) => setDetails({ ...details, tags: event.target.value })}
        />
        <p className="text-xs text-muted-foreground">Up to {MAX_TAGS}, separated by commas.</p>
      </div>
      {listing ? (
        <div className="flex justify-end">
          <Button type="button" variant="outline" disabled={busy} onClick={() => saveDetails.mutate()}>
            {saveDetails.isPending ? "Saving…" : "Save details"}
          </Button>
        </div>
      ) : null}

      <div className="grid gap-5 border-t border-border pt-6">
        <div>
          <h2 className="text-lg font-medium">{listing ? "Publish a new version" : "Version"}</h2>
          {listing ? (
            <p className="mt-2 text-sm text-muted-foreground">
              A new version shares {agent.name} as it is saved now. Earlier versions stay in the
              history, and copies people already forked are not changed.
              {hidden ? " It also puts the agent back in the gallery." : ""}
            </p>
          ) : null}
        </div>
        <div className="grid gap-5 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor="listing-version">Version number</Label>
            <Input
              id="listing-version"
              value={version}
              maxLength={14}
              inputMode="decimal"
              onChange={(event) => setVersion(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="listing-notes">{listing ? "Release notes" : "Changelog"}</Label>
            <Textarea
              id="listing-notes"
              rows={2}
              value={notes}
              maxLength={MAX_RELEASE_NOTES}
              placeholder="What changed in this version."
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-4 text-sm">
          <p className="font-medium">What becomes public</p>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-soft">
            {shared.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-3 font-medium">What never does</p>
          <p className="mt-1 text-soft">
            Your conversations, your email and account, your credits, this agent’s public link and
            {shareKnowledge ? " anything else in your account." : " its knowledge."}
          </p>
        </div>
        {agent.knowledge ? (
          <label className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 text-sm">
            <Checkbox
              checked={shareKnowledge}
              onCheckedChange={(value) => setShareKnowledge(value === true)}
              className="mt-0.5"
            />
            <span>
              Also share this agent’s knowledge ({agent.knowledge.length.toLocaleString("en")} characters).
              <span className="block text-xs text-muted-foreground">
                Leave this off if the knowledge holds anything private. It is asked again for every version.
              </span>
            </span>
          </label>
        ) : null}
        <label className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 text-sm">
          <Checkbox
            checked={confirmed}
            onCheckedChange={(value) => setConfirmed(value === true)}
            className="mt-0.5"
          />
          <span>
            I’ve checked that what I’m sharing has no passwords, keys or private information, and I
            want it to be public.
          </span>
        </label>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !confirmed}>
            <Upload />
            {publish.isPending
              ? "Publishing…"
              : listing
                ? `Publish version ${version.trim() || "…"}`
                : "Publish to Community"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Manage({ listing }: { listing: MyListing }) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<"unpublish" | "delete" | null>(null);
  const detail = useQuery(listingQuery(listing.id));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["community"] });
  const hidden = listing.visibility === "private";

  const visibility = useMutation({
    mutationFn: (next: "public" | "private") => setListingVisibility(listing.id, next),
    onSuccess: async (_, next) => {
      await refresh();
      toast.success(next === "private" ? "Unpublished. Only you can see it now." : "It's back in the gallery");
    },
    onError: () => toast.error("That couldn't be changed. Try again."),
    onSettled: () => setConfirming(null),
  });
  const remove = useMutation({
    mutationFn: () => deleteListing(listing.id),
    onSuccess: async () => {
      await refresh();
      toast.success("Deleted from the Community. Your own agent is untouched.");
    },
    onError: () => toast.error("It couldn't be deleted. Try again."),
    onSettled: () => setConfirming(null),
  });
  const busy = visibility.isPending || remove.isPending;

  return (
    <>
      <section className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8" aria-labelledby="history-heading">
        <h2 id="history-heading" className="text-lg font-medium">
          Version history
        </h2>
        {detail.isPending ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading versions…</p>
        ) : detail.isError || !detail.data ? (
          <p role="alert" className="mt-3 text-sm text-muted-foreground">
            The versions couldn’t be loaded.
          </p>
        ) : (
          <ol className="mt-4 grid gap-3">
            {detail.data.versions.map((item) => {
              const changed = changeLabels(item.changes);
              return (
                <li key={item.version} className="rounded-xl border border-border p-4">
                  <p className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-mono text-sm">v{item.version}</span>
                    <span className="text-xs text-quiet">{formatDay(item.createdAt)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-soft">
                    {item.notes || "No release notes."}
                  </p>
                  {changed.length > 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">Changed: {changed.join(", ")}</p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="mt-8 rounded-2xl border border-border p-6 sm:p-8" aria-labelledby="manage-heading">
        <h2 id="manage-heading" className="text-lg font-medium">
          Unpublish or delete
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Unpublishing hides it from everyone but keeps its versions and likes, so you can publish
          it again. Deleting removes it from the Community for good. Neither touches your own agent
          or copies people already forked.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/community/agent/$listingId" params={{ listingId: listing.id }}>
              <ExternalLink />
              View its page
            </Link>
          </Button>
          {hidden ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => visibility.mutate("public")}>
              <Upload />
              Publish again
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => (confirming === "unpublish" ? visibility.mutate("private") : setConfirming("unpublish"))}
            >
              <EyeOff />
              {confirming === "unpublish" ? "Confirm unpublish" : "Unpublish"}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="text-destructive hover:text-destructive"
            disabled={busy}
            onClick={() => (confirming === "delete" ? remove.mutate() : setConfirming("delete"))}
          >
            <Trash2 />
            {confirming === "delete" ? "Confirm delete" : "Delete from Community"}
          </Button>
        </div>
      </section>
    </>
  );
}
