import type { CSSProperties } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { Search, Upload } from "lucide-react";
import { z } from "zod";

import { CommunityShell } from "@/components/community/community-shell";
import { AgentCard, CardSkeletons, useSignedIn } from "@/components/community/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { galleryQuery } from "@/lib/community";
import { CATEGORIES, SORTS, VIEWS, asCategory, asSort, asView } from "@/lib/community-shared";
import { cn } from "@/lib/utils";

const TITLE = "Community — AI agents to discover and fork | ai18z";
const DESCRIPTION =
  "Browse AI agents published by ai18z creators. Preview how each one answers, like the ones you rate, and fork a copy to make your own.";

const searchSchema = z.object({
  view: z.string().default("").catch(""),
  q: z.string().default("").catch(""),
  category: z.string().default("").catch(""),
  sort: z.string().default("").catch(""),
});

export const Route = createFileRoute("/community/")({
  staticData: { sitemap: true },
  validateSearch: searchSchema,
  // Unused filters stay out of the address.
  search: { middlewares: [stripSearchParams({ view: "", q: "", category: "", sort: "" })] },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GalleryPage,
});

const HEADINGS = {
  discover: "All agents",
  trending: "Trending this week",
  recent: "Recently published",
} as const;

const chip = (active: boolean) =>
  cn(
    "rounded-full border px-3 py-1 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
    active
      ? "border-primary bg-signal-wash text-foreground"
      : "border-border text-muted-foreground hover:border-rule-bright hover:text-foreground",
  );

function GalleryPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const signedIn = useSignedIn();
  const view = asView(search.view);
  const category = asCategory(search.category);
  const sort = VIEWS[view] ?? asSort(search.sort);
  const q = search.q.trim().slice(0, 80);
  const filtered = q !== "" || category !== "";

  const gallery = useInfiniteQuery(galleryQuery({ q, category, sort, creator: "" }));
  const listings = gallery.data?.pages.flat() ?? [];

  return (
    <CommunityShell tab={view}>
      <section data-flow="hero" className="shell pb-10 pt-14 lg:pt-20">
        <p className="eyebrow arrive flex items-center gap-3">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />
          Community
        </p>
        <h1 className="display text-hero mt-6 max-w-5xl">
          <span className="rise-line">Agents worth copying.</span>
          <span className="rise-line text-soft" style={{ "--i": 1 } as CSSProperties}>
            Fork one, make it yours.
          </span>
        </h1>
        <p className="text-lede arrive mt-8 max-w-xl text-soft" style={{ "--i": 2 } as CSSProperties}>
          Agents published by the people who built them. Try how one answers, then fork it: you
          get your own copy to change, and its creator keeps the credit.
        </p>
        <Button asChild variant="outline" className="arrive mt-8" style={{ "--i": 3 } as CSSProperties}>
          <Link to="/community/mine">
            <Upload />
            Publish your agent
          </Link>
        </Button>
      </section>

      <section className="shell border-t border-border py-10" aria-labelledby="gallery-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="gallery-heading" className="display text-heading-l">
            {HEADINGS[view]}
          </h2>
          {view === "discover" ? (
            <div className="flex items-center gap-2">
              <span id="sort-label" className="text-sm text-muted-foreground">
                Sort by
              </span>
              <Select
                value={sort}
                onValueChange={(value) =>
                  void navigate({ to: ".", search: (prev) => ({ ...prev, sort: value }), replace: true })
                }
              >
                <SelectTrigger aria-labelledby="sort-label" className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORTS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>

        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-quiet" aria-hidden="true" />
          <Input
            type="search"
            value={search.q}
            maxLength={80}
            aria-label="Search agents"
            placeholder="Search by name, creator, description or category"
            className="pl-9"
            onChange={(event) =>
              void navigate({ to: ".", search: (prev) => ({ ...prev, q: event.target.value }), replace: true })
            }
          />
        </div>
        <div role="group" aria-label="Category" className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={category === ""}
            className={chip(category === "")}
            onClick={() => void navigate({ to: ".", search: (prev) => ({ ...prev, category: "" }), replace: true })}
          >
            All
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={category === item.value}
              className={chip(category === item.value)}
              onClick={() =>
                void navigate({ to: ".", search: (prev) => ({ ...prev, category: item.value }), replace: true })
              }
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-8">
          {gallery.isPending ? (
            <CardSkeletons />
          ) : gallery.isError ? (
            <div role="alert" className="rounded-2xl border border-border bg-card p-8">
              <p className="text-muted-foreground">The gallery couldn’t be loaded.</p>
              <Button type="button" variant="outline" className="mt-5" onClick={() => void gallery.refetch()}>
                Try again
              </Button>
            </div>
          ) : listings.length === 0 ? (
            filtered ? (
              <div className="rounded-2xl border border-border bg-card p-8">
                <h3 className="text-xl font-medium">No agents match</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Try another word or category.
                </p>
                <Button asChild variant="outline" className="mt-5">
                  <Link to="/community" search={search.view ? { view: search.view } : {}}>
                    Clear search
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-8">
                <h3 className="text-xl font-medium">No agents published yet</h3>
                <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                  Be the first. Publishing shares an agent’s instructions and settings so others can
                  fork it; your conversations and account stay private.
                </p>
                <ol className="mt-5 grid max-w-lg gap-2 text-sm text-soft">
                  <li>1. Build an agent, or open one you already have.</li>
                  <li>2. In its settings, choose Publish to Community.</li>
                  <li>3. Add a description and category, then confirm.</li>
                </ol>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Button asChild>
                    <Link to="/agents">Publish one of your agents</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/builder">Build an agent</Link>
                  </Button>
                </div>
              </div>
            )
          ) : (
            <>
              <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {listings.map((listing) => (
                  <AgentCard key={listing.id} listing={listing} signedIn={signedIn} />
                ))}
              </ul>
              {gallery.hasNextPage ? (
                <div className="mt-8 flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={gallery.isFetchingNextPage}
                    onClick={() => void gallery.fetchNextPage()}
                  >
                    {gallery.isFetchingNextPage ? "Loading…" : "Load more agents"}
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
