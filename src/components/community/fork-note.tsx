import { Link } from "@tanstack/react-router";
import { GitFork } from "lucide-react";

import type { Fork } from "@/lib/community";
import { cn } from "@/lib/utils";

/** Credit for the agent a copy was forked from; the original may have been deleted since. */
export function ForkNote({ fork, className }: { fork: Fork; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground", className)}>
      <GitFork className="size-3.5 shrink-0" aria-hidden="true" />
      <span>Forked from</span>
      {fork.sourceCreator ? (
        <Link
          to="/creators/$username"
          params={{ username: fork.sourceCreator }}
          className="underline underline-offset-4 hover:text-foreground"
        >
          @{fork.sourceCreator}
        </Link>
      ) : (
        <span>a creator</span>
      )}
      <span aria-hidden="true">·</span>
      {fork.listingId ? (
        <Link
          to="/community/agent/$listingId"
          params={{ listingId: fork.listingId }}
          className="max-w-full truncate underline underline-offset-4 hover:text-foreground"
        >
          {fork.sourceName} v{fork.version}
        </Link>
      ) : (
        <span>
          {fork.sourceName} v{fork.version} (the original was deleted)
        </span>
      )}
    </p>
  );
}
