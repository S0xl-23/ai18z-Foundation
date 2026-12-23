import { toggleTheme } from "@/lib/theme";
import { BrandLogo } from "@/components/brand-logo";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, getRouteApi, useNavigate, useParams } from "@tanstack/react-router";
import {
  ChevronDown,
  Contrast,
  LayoutGrid,
  LogOut,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { agentsQuery } from "@/lib/agents";
import {
  createThread,
  deleteThread,
  searchThreadsQuery,
  threadsQuery,
  type ChatThread,
} from "@/lib/chat-queries";
import { ALL_AGENTS, MIN_SEARCH_LENGTH, WHEN_FILTERS, filterThreads } from "@/lib/chat-shared";
import { profileQuery } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { AgentSettingsDialog } from "./agent-settings-dialog";
import { ProfileDialog, initials } from "./profile-dialog";

const chatRoute = getRouteApi("/_authenticated/chat");

export function ChatSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const params = useParams({ strict: false });
  const activeId = params.threadId;
  const { data: threads } = useSuspenseQuery(threadsQuery);
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [editingProfile, setEditingProfile] = useState(false);
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const search = chatRoute.useSearch();
  const [editingAgents, setEditingAgents] = useState(false);
  const [removing, setRemoving] = useState<ChatThread | null>(null);
  const [text, setText] = useState(search.q);

  // Values from the address bar are only used when they name something real.
  const agentFilter = agents.some((agent) => agent.id === search.agent) ? search.agent : ALL_AGENTS;
  const whenFilter = WHEN_FILTERS.some((item) => item.value === search.when) ? search.when : "any";
  const filtering = text.trim() !== "" || agentFilter !== ALL_AGENTS || whenFilter !== "any";
  const activeThread = threads.find((thread) => thread.id === activeId);
  const agentName = (id: string | null) => agents.find((agent) => agent.id === id)?.name ?? null;

  // Search and filters live in the address, so they survive a reload and switching conversations.
  const setSearch = (patch: Partial<typeof search>) => {
    const next = { ...search, ...patch };
    return activeId
      ? navigate({
          to: "/chat/$threadId",
          params: { threadId: activeId },
          search: next,
          replace: true,
        })
      : navigate({ to: "/chat", search: next, replace: true });
  };

  // Typing filters titles at once; the address and the message search follow after a pause.
  useEffect(() => {
    const next = text.trim();
    if (next === search.q) return;
    const timer = setTimeout(() => void setSearch({ q: next }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, search.q, activeId]);

  const messageSearch = useQuery(searchThreadsQuery(search.q));
  const searchingMessages = text.trim().length >= MIN_SEARCH_LENGTH && messageSearch.isFetching;
  const visible = useMemo(
    () =>
      filterThreads(threads, {
        q: text,
        agent: agentFilter,
        when: whenFilter,
        messageMatches: messageSearch.data ? new Set(messageSearch.data) : null,
        now: Date.now(),
      }),
    [threads, text, agentFilter, whenFilter, messageSearch.data],
  );

  const clearFilters = () => {
    setText("");
    void setSearch({ q: "", agent: ALL_AGENTS, when: "any" });
  };

  const create = useMutation({
    mutationFn: (agentId: string | null) => createThread(agentId),
    onSuccess: async (threadId) => {
      await queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey });
      onNavigate?.();
      await navigate({ to: "/chat/$threadId", params: { threadId }, search });
    },
    onError: () => toast.error("A new conversation couldn't be started. Try again."),
  });

  const remove = useMutation({
    mutationFn: deleteThread,
    onSuccess: async (_, threadId) => {
      await queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey });
      setRemoving(null);
      if (threadId === activeId) await navigate({ to: "/chat", search });
    },
    onError: () => toast.error("The conversation couldn't be deleted. Try again."),
  });

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-4 pt-4">
        <Link to="/" className="wordmark" aria-label="ai18z home">
          <BrandLogo />
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Switch between light and dark"
          className="grid size-9 place-items-center rounded-full text-soft transition-colors hover:bg-secondary hover:text-foreground"
        >
          <Contrast size={16} />
        </button>
      </div>

      <div className="px-3 pt-4">
        {agents.length > 1 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" className="w-full justify-start" disabled={create.isPending}>
                <Plus />
                New conversation
                <ChevronDown className="ml-auto" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>Talk to</DropdownMenuLabel>
              {agents.map((agent) => (
                <DropdownMenuItem key={agent.id} onSelect={() => create.mutate(agent.id)}>
                  <span className="truncate">{agent.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button
            type="button"
            className="w-full justify-start"
            disabled={create.isPending}
            onClick={() => create.mutate(agents[0]?.id ?? null)}
          >
            <Plus />
            New conversation
          </Button>
        )}
      </div>

      <div className="grid gap-2 px-3 pt-3">
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet"
          />
          <Input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-label="Search conversations"
            placeholder="Search conversations"
            maxLength={100}
            className="pl-9"
          />
        </div>
        <div className={cn("grid gap-2", agents.length > 1 && "grid-cols-2")}>
          {agents.length > 1 ? (
            <Select value={agentFilter} onValueChange={(agent) => void setSearch({ agent })}>
              <SelectTrigger aria-label="Filter by agent" className="h-8 min-w-0 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_AGENTS}>All agents</SelectItem>
                {agents.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <Select value={whenFilter} onValueChange={(when) => void setSearch({ when })}>
            <SelectTrigger aria-label="Filter by date" className="h-8 min-w-0 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WHEN_FILTERS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <nav aria-label="Conversations" className="mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="flex items-center justify-between px-2 pb-2">
          <p className="eyebrow" aria-live="polite">
            {filtering ? `${visible.length} of ${threads.length} conversations` : "Conversations"}
          </p>
          {filtering ? (
            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center gap-1 text-xs text-soft hover:text-foreground"
            >
              <X size={12} />
              Clear
            </button>
          ) : null}
        </div>
        {visible.length === 0 ? (
          <p className="px-2 text-sm text-muted-foreground">
            {threads.length === 0
              ? "No conversations yet."
              : searchingMessages
                ? "Searching your messages…"
                : "No conversations match."}
          </p>
        ) : (
          <ul className="grid gap-0.5">
            {visible.map((thread) => {
              const agent = agents.length > 1 ? agentName(thread.agentId) : null;
              return (
                <li
                  key={thread.id}
                  className={cn(
                    "group/row grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-md transition-colors hover:bg-secondary",
                    thread.id === activeId && "bg-secondary",
                  )}
                >
                  <Link
                    to="/chat/$threadId"
                    params={{ threadId: thread.id }}
                    search={search}
                    onClick={onNavigate}
                    className="min-w-0 px-2 py-2"
                  >
                    <span
                      className={cn(
                        "block truncate text-sm text-soft",
                        thread.id === activeId && "font-medium text-foreground",
                      )}
                    >
                      {thread.title}
                    </span>
                    {agent ? (
                      <span className="block truncate text-xs text-quiet">{agent}</span>
                    ) : null}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Delete ${thread.title}`}
                    onClick={() => setRemoving(thread)}
                    className="mr-1 grid size-7 shrink-0 place-items-center rounded text-quiet transition-colors hover:text-destructive"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <div className="grid gap-2 border-t border-border px-3 pt-3">
        <Button asChild variant="outline" className="w-full justify-start">
          <Link to="/agents" onClick={() => onNavigate?.()}>
            <LayoutGrid />
            Your agents
          </Link>
        </Button>
        <Button asChild variant="outline" className="w-full justify-start">
          <Link to="/builder">
            <Wand2 />
            Build an agent
          </Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start"
          onClick={() => setEditingAgents(true)}
        >
          <SlidersHorizontal />
          Agent settings
        </Button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 p-3">
        <button
          type="button"
          onClick={() => setEditingProfile(true)}
          className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-md p-1.5 text-left transition-colors hover:bg-secondary"
        >
          <Avatar className="size-9">
            <AvatarImage src={profile.avatarUrl ?? undefined} alt="" />
            <AvatarFallback>{initials(profile.displayName)}</AvatarFallback>
          </Avatar>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{profile.displayName}</span>
            <span className="block truncate text-xs text-muted-foreground">Edit profile</span>
          </span>
        </button>
        <button
          type="button"
          onClick={signOut}
          aria-label="Sign out"
          className="grid size-9 place-items-center rounded-full text-soft transition-colors hover:bg-secondary hover:text-foreground"
        >
          <LogOut size={16} />
        </button>
      </div>

      <ProfileDialog profile={profile} open={editingProfile} onOpenChange={setEditingProfile} />
      <AgentSettingsDialog
        open={editingAgents}
        onOpenChange={setEditingAgents}
        agents={agents}
        profile={profile}
        initialAgentId={activeThread?.agentId ?? null}
      />

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              “{removing?.title}” and all of its messages will be removed for good.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                if (removing) remove.mutate(removing.id);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
