import { Link, getRouteApi, useNavigate } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowUpRight,
  BookOpen,
  Cpu,
  ListChecks,
  PanelRight,
  Search,
  Terminal,
  X,
} from "lucide-react";
import { usePromptInputController } from "@/components/ai-elements/prompt-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Agent } from "@/lib/agents";
import { PROMPT_KITS, WORKSPACE_ACTIONS } from "@/lib/workspace-tools";
import { AgentMark } from "./agent-mark";

const route = getRouteApi("/_authenticated/chat");

export function WorkspaceConsole({
  threadId,
  agentName,
  busy,
  count,
  matches,
  toolsEnabled,
  onRun,
  contextOpen,
  onToggleContext,
}: {
  threadId: string;
  agentName: string;
  busy: boolean;
  count: number;
  matches: number;
  toolsEnabled: boolean;
  onRun: (text: string) => void;
  contextOpen: boolean;
  onToggleContext: () => void;
}) {
  const search = route.useSearch();
  const navigate = useNavigate();
  return (
    <header className="workspace-topbar shrink-0 border-b border-border px-4 py-4 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <AgentMark className="size-10" />
          <div className="min-w-0">
            <p className="font-mono text-[0.6rem] uppercase tracking-[0.24em] text-signal">
              Agent workspace / ai18z
            </p>
            <h1 className="truncate text-lg font-medium">{agentName}</h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span
            role="status"
            className="hidden items-center gap-2 font-mono text-[0.65rem] uppercase tracking-wider text-soft sm:flex"
          >
            <span className={`size-1.5 rounded-full ${busy ? "bg-signal" : "bg-success"}`} />
            {busy ? "Responding" : "Ready"}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Agent context"
            aria-pressed={contextOpen}
            onClick={onToggleContext}
          >
            <PanelRight size={17} />
          </Button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {WORKSPACE_ACTIONS.map((action) => (
          <Button
            key={action.id}
            variant="outline"
            size="sm"
            disabled={!toolsEnabled}
            onClick={() => onRun(action.prompt)}
            className="bg-card text-xs"
          >
            {action.id === "summary" ? <ArrowDownToLine size={14} /> : <ListChecks size={14} />}
            {action.label}
          </Button>
        ))}
        <span className="ml-auto font-mono text-[0.65rem] text-muted-foreground">
          {count} messages
        </span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Search size={14} className="shrink-0 text-muted-foreground" />
        <Input
          aria-label="Find in this conversation"
          placeholder="Find in this conversation…"
          className="h-8 min-w-0 border-border bg-background/70 text-xs shadow-none"
          value={search.find}
          onChange={(event) =>
            void navigate({
              to: "/chat/$threadId",
              params: { threadId },
              search: (prev) => ({ ...prev, find: event.target.value }),
              replace: true,
            })
          }
        />
        {search.find ? (
          <>
            <span aria-live="polite" className="shrink-0 text-xs text-muted-foreground">
              {matches} matches
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Clear conversation search"
              onClick={() =>
                void navigate({
                  to: "/chat/$threadId",
                  params: { threadId },
                  search: (prev) => ({ ...prev, find: "" }),
                  replace: true,
                })
              }
            >
              <X size={14} />
            </Button>
          </>
        ) : null}
      </div>
    </header>
  );
}

export function PromptKits({ disabled }: { disabled: boolean }) {
  const { textInput } = usePromptInputController();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-wider text-muted-foreground">
        <Terminal size={12} />
        Prompt kits
      </span>
      {PROMPT_KITS.map((kit) => (
        <Button
          key={kit.label}
          variant="outline"
          size="sm"
          className="h-7 bg-card text-[0.7rem]"
          disabled={disabled}
          onClick={() => {
            textInput.setInput(kit.text);
            document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Message"]')?.focus();
          }}
        >
          {kit.label}
        </Button>
      ))}
    </div>
  );
}

export function ReusePrompt({ text, disabled }: { text: string; disabled: boolean }) {
  const { textInput } = usePromptInputController();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={disabled}
      className="h-7 text-xs text-muted-foreground"
      onClick={() => {
        textInput.setInput(text);
        document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Message"]')?.focus();
      }}
    >
      Reuse prompt
    </Button>
  );
}

export function AgentContext({ agent, onClose }: { agent: Agent | null; onClose: () => void }) {
  return (
    <aside
      aria-label="Agent context panel"
      className="workspace-context w-full shrink-0 overflow-y-auto border-b border-border bg-card p-5 xl:w-72 xl:border-b-0 xl:border-l"
    >
      <div className="mb-6 flex items-center justify-between">
        <p className="eyebrow text-[0.65rem]">Context / configuration</p>
        <Button variant="ghost" size="icon-sm" aria-label="Close agent context" onClick={onClose}>
          <X size={15} />
        </Button>
      </div>
      {agent ? (
        <>
          <div className="workspace-module">
            <Cpu size={18} className="text-signal" />
            <h2 className="mt-3 font-medium">{agent.name}</h2>
            <p className="mt-1 font-mono text-xs uppercase tracking-wider text-signal">
              {agent.tier} tier
            </p>
            <dl className="mt-4 space-y-3 text-xs">
              {[
                ["Tone", agent.tone],
                ["Response length", agent.responseLength],
                ["Reply language", agent.replyLanguage || "Automatic"],
                ["Deeper thinking", agent.deepThinking ? "Enabled" : "Off"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right capitalize">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="workspace-module mt-3">
            <BookOpen size={18} className="text-signal" />
            <h3 className="mt-3 text-sm font-medium">Knowledge & instructions</h3>
            <p className="mt-2 text-xs text-muted-foreground">
              {agent.knowledge.length.toLocaleString("en")} knowledge characters ·{" "}
              {agent.instructions.length.toLocaleString("en")} instruction characters
            </p>
            <p className="mt-3 whitespace-pre-wrap break-words text-xs text-soft">
              {agent.focus || "No fixed subject. Your agent follows its saved instructions."}
            </p>
          </div>
          <p className="my-5 text-xs leading-relaxed text-muted-foreground">
            Settings come from your saved agent. Conversation tools send a normal message, using the
            same agent and history. They don’t add browsing or autonomous actions.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link to="/agents/$agentId/settings" params={{ agentId: agent.id }}>
              Configure agent
              <ArrowUpRight size={15} />
            </Link>
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">No saved agent settings are available.</p>
      )}
    </aside>
  );
}
