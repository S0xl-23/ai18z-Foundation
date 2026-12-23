import {
  Outlet,
  createFileRoute,
  redirect,
  stripSearchParams,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { agentsQuery } from "@/lib/agents";
import { threadsQuery } from "@/lib/chat-queries";
import { profileQuery } from "@/lib/profile";

const DESCRIPTION =
  "Chat with your own ai18z assistant. Keep separate conversations, saved to your account.";

// Search text and filters for the conversation list; shared by every chat page.
// zod 4 schemas are passed directly (the zod adapter only types zod 3).
const SEARCH_DEFAULTS = { q: "", agent: "all", when: "any", find: "" };
const searchSchema = z.object({
  q: z.string().default(SEARCH_DEFAULTS.q).catch(SEARCH_DEFAULTS.q),
  agent: z.string().default(SEARCH_DEFAULTS.agent).catch(SEARCH_DEFAULTS.agent),
  when: z.string().default(SEARCH_DEFAULTS.when).catch(SEARCH_DEFAULTS.when),
  find: z.string().default(SEARCH_DEFAULTS.find).catch(SEARCH_DEFAULTS.find),
});

export const Route = createFileRoute("/_authenticated/chat")({
  staticData: { sitemap: false },
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  head: () => ({
    meta: [
      { title: "Chat — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Chat — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  // Runs before any chat page loads, so no conversation is made until setup is done.
  beforeLoad: async ({ context }) => {
    const agents = await context.queryClient.ensureQueryData(agentsQuery);
    if (agents.length === 0) throw redirect({ to: "/welcome", replace: true });
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(threadsQuery),
      context.queryClient.ensureQueryData(profileQuery),
    ]);
  },
  component: ChatLayout,
  errorComponent: ChatError,
  notFoundComponent: () => <ChatMessage text="This page doesn't exist." />,
});

function ChatMessage({ text }: { text: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-6 text-center">
      <div>
        <p className="text-muted-foreground">{text}</p>
        <a href="/chat" className="link-rule mt-6">
          Back to chat
        </a>
      </div>
    </div>
  );
}

function ChatError({ error }: ErrorComponentProps) {
  console.error(error);
  return <ChatMessage text="The chat couldn't be loaded. Try again in a moment." />;
}

function ChatLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="workspace-frame flex h-dvh bg-background text-foreground">
      <aside className="workspace-sidebar hidden w-72 shrink-0 border-r border-border bg-card md:block">
        <ChatSidebar />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-border px-4 md:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open conversations"
            className="grid size-9 place-items-center rounded-full text-soft hover:bg-secondary"
          >
            <Menu size={18} />
          </button>
          <span className="wordmark inline-flex items-center gap-2 text-xl">
            <img src="/favicon.png" alt="" width={28} height={28} className="size-7 rounded-lg" />
            ai18z
          </span>
        </header>
        <Outlet />
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Conversations</SheetTitle>
          <SheetDescription className="sr-only">
            Search and switch conversations, start a new one, or change your agents and profile.
          </SheetDescription>
          <ChatSidebar onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
