import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  CalendarDays,
  Code2,
  Eye,
  GitFork,
  Globe,
  GraduationCap,
  Heart,
  MessageCircle,
  PenLine,
  Search,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { formatDay } from "@/components/agents/agents-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { agentsQuery } from "@/lib/agents";
import { communityErrorMessage, forkListing, setLike, type Listing } from "@/lib/community";
import { asIcon, categoryLabel, type IconKey } from "@/lib/community-shared";
import { rememberDestination } from "@/lib/sign-in-destination";
import { cn } from "@/lib/utils";

const ICON_SHAPES: Record<IconKey, LucideIcon> = {
  star: Sparkles,
  bot: Bot,
  book: BookOpen,
  code: Code2,
  pen: PenLine,
  chart: BarChart3,
  briefcase: Briefcase,
  school: GraduationCap,
  search: Search,
  chat: MessageCircle,
  calendar: CalendarDays,
  globe: Globe,
};

/** The picture a creator chose for a published agent. */
export function AgentIcon({ icon, className }: { icon: string; className?: string }) {
  const Shape = ICON_SHAPES[asIcon(icon)];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-secondary text-foreground",
        className,
      )}
    >
      <Shape className="size-5" />
    </span>
  );
}

/** A creator's picture: their first letter, so nothing from the account is shown. */
export function CreatorAvatar({ username, className }: { username: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full bg-primary font-mono text-[0.65rem] uppercase text-primary-foreground",
        className,
      )}
    >
      {username.slice(0, 1)}
    </span>
  );
}

/** Whether someone is signed in; null until the browser has said. */
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);
  return signedIn;
}

/** Sends a signed-out visitor to sign in and brings them back to the gallery afterwards. */
function useSignInFirst() {
  const navigate = useNavigate();
  return () => {
    rememberDestination("/community");
    void navigate({ to: "/auth" });
  };
}

export function LikeButton({
  listing,
  signedIn,
}: {
  listing: Pick<Listing, "id" | "name" | "likes" | "liked">;
  signedIn: boolean | null;
}) {
  const queryClient = useQueryClient();
  const signInFirst = useSignInFirst();
  const [state, setState] = useState({ liked: listing.liked, likes: listing.likes });
  // Fresh numbers from the gallery replace what was shown after a click.
  useEffect(() => {
    setState({ liked: listing.liked, likes: listing.likes });
  }, [listing.liked, listing.likes]);

  const like = useMutation({
    mutationFn: (liked: boolean) => setLike(listing.id, liked),
    onSuccess: (likes, liked) => {
      setState({ liked, likes });
      void queryClient.invalidateQueries({ queryKey: ["community"] });
    },
    onError: () => toast.error("Your like couldn't be saved. Try again."),
  });

  return (
    <button
      type="button"
      aria-pressed={state.liked}
      aria-label={`${state.liked ? "Unlike" : "Like"} ${listing.name}, ${state.likes} ${state.likes === 1 ? "like" : "likes"}`}
      // One request at a time, so quick clicks can't count twice.
      disabled={like.isPending}
      onClick={() => {
        if (signedIn === false) {
          toast("Sign in to like agents", { action: { label: "Sign in", onClick: signInFirst } });
          return;
        }
        like.mutate(!state.liked);
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm tabular-nums transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
        state.liked ? "text-signal" : "text-muted-foreground",
      )}
    >
      <Heart className={cn("size-4", state.liked ? "fill-current" : "")} />
      {state.likes}
    </button>
  );
}

export function ForkButton({
  listing,
  signedIn,
  size = "sm",
}: {
  listing: Pick<Listing, "id" | "name">;
  signedIn: boolean | null;
  size?: "sm" | "default";
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signInFirst = useSignInFirst();

  const fork = useMutation({
    mutationFn: () => forkListing(listing.id),
    onSuccess: async ({ agentId, trimmed }) => {
      window.__lovableEvents?.track?.("project.agent_forked", {});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ["community"] }),
      ]);
      toast.success(
        trimmed
          ? `Your copy of ${listing.name} is ready. It starts on the Basic tier, so its advanced settings and anything over Basic's size were left out.`
          : `Your copy of ${listing.name} is ready. Change anything you like.`,
      );
      await navigate({ to: "/agents/$agentId/settings", params: { agentId } });
    },
    onError: (error) => toast.error(communityErrorMessage(error, "The agent couldn't be forked. Try again.")),
  });

  return (
    <Button
      type="button"
      size={size}
      disabled={fork.isPending}
      aria-label={`Fork ${listing.name}`}
      onClick={() => (signedIn === false ? signInFirst() : fork.mutate())}
    >
      <GitFork />
      {fork.isPending ? "Forking…" : "Fork agent"}
    </Button>
  );
}

export function AgentCard({ listing, signedIn }: { listing: Listing; signedIn: boolean | null }) {
  return (
    <li className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-6 transition-colors hover:border-rule">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <AgentIcon icon={listing.icon} />
        <div className="min-w-0">
          <h3 className="truncate text-xl font-medium">
            <Link
              to="/community/agent/$listingId"
              params={{ listingId: listing.id }}
              className="hover:underline hover:underline-offset-4"
            >
              {listing.name}
            </Link>
          </h3>
          <Link
            to="/creators/$username"
            params={{ username: listing.creator }}
            className="mt-1 inline-flex max-w-full items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <CreatorAvatar username={listing.creator} className="size-5" />
            <span className="truncate">@{listing.creator}</span>
          </Link>
        </div>
      </div>
      <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-soft">{listing.description}</p>
      <p className="eyebrow mt-4 truncate">{categoryLabel(listing.category)}</p>
      {listing.tags.length > 0 ? (
        <ul aria-label="Tags" className="mt-3 flex flex-wrap gap-1.5">
          {listing.tags.map((tag) => (
            <li key={tag} className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <LikeButton listing={listing} signedIn={signedIn} />
        <span className="inline-flex items-center gap-1.5 tabular-nums" title="Forks">
          <GitFork className="size-4" aria-hidden="true" />
          {listing.forks}
          <span className="sr-only">{listing.forks === 1 ? "fork" : "forks"}</span>
        </span>
        <span className="ml-auto text-xs text-quiet">Updated {formatDay(listing.updatedAt)}</span>
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Button asChild size="sm" variant="outline">
          <Link
            to="/community/agent/$listingId"
            params={{ listingId: listing.id }}
            aria-label={`Preview ${listing.name}`}
          >
            <Eye />
            Preview
          </Link>
        </Button>
        <ForkButton listing={listing} signedIn={signedIn} />
      </div>
    </li>
  );
}

export function CardSkeletons({ count = 6 }: { count?: number }) {
  return (
    <ul aria-label="Loading agents" aria-busy="true" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-xl" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton className="mt-5 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-5/6" />
          <Skeleton className="mt-8 h-8 w-40" />
        </li>
      ))}
    </ul>
  );
}
