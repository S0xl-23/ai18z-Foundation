import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { FlowField } from "@/components/flow-field";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { cn } from "@/lib/utils";

export type CommunityTab = "discover" | "trending" | "recent" | "mine" | "forks" | null;

const tabClass = (active: boolean) =>
  cn(
    "shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
    active
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border bg-card text-muted-foreground hover:border-rule-bright hover:text-foreground",
  );

/** The frame shared by every Community page: site header, the five sections, footer. */
export function CommunityShell({ tab, children }: { tab: CommunityTab; children: ReactNode }) {
  const current = (name: CommunityTab) => (tab === name ? ({ "aria-current": "page" } as const) : {});
  return (
    <div className="route-enter relative min-h-screen bg-background text-foreground">
      <FlowField />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="relative z-10">
        <nav aria-label="Community sections" className="border-b border-border bg-scrim">
          <div className="shell flex gap-2 overflow-x-auto py-3">
            <Link to="/community" className={tabClass(tab === "discover")} {...current("discover")}>
              Discover
            </Link>
            <Link
              to="/community"
              search={{ view: "trending" }}
              className={tabClass(tab === "trending")}
              {...current("trending")}
            >
              Trending
            </Link>
            <Link
              to="/community"
              search={{ view: "recent" }}
              className={tabClass(tab === "recent")}
              {...current("recent")}
            >
              Recently published
            </Link>
            <Link to="/community/mine" className={tabClass(tab === "mine")} {...current("mine")}>
              My published agents
            </Link>
            <Link to="/community/forks" className={tabClass(tab === "forks")} {...current("forks")}>
              My forks
            </Link>
          </div>
        </nav>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function CommunityMessage({ tab = null, text }: { tab?: CommunityTab; text: string }) {
  return (
    <CommunityShell tab={tab}>
      <section className="shell py-16">
        <p className="text-muted-foreground">{text}</p>
        <Link to="/community" className="link-rule mt-6">
          Back to the gallery
        </Link>
      </section>
    </CommunityShell>
  );
}
