import { useChat } from "@ai-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputProvider,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { supabase } from "@/integrations/supabase/client";
import { threadQuery, threadsQuery } from "@/lib/chat-queries";
import { MAX_MESSAGE_LENGTH, firstMessageKey } from "@/lib/chat-shared";
import { AgentMark } from "./agent-mark";
import { DictationButton } from "./dictation-button";
import { Button } from "@/components/ui/button";
import type { Agent } from "@/lib/agents";
import { canRunConversationTool, matchingMessages, messageText } from "@/lib/workspace-tools";
import { AgentContext, PromptKits, ReusePrompt, WorkspaceConsole } from "./workspace-console";

const STARTERS = [
  "Help me write a clear, friendly email",
  "Help me make a plan for my week",
  "Explain a tricky concept in simple terms",
];

export function ChatWindow({
  threadId,
  agentName,
  agent,
  initialMessages,
}: {
  threadId: string;
  agentName: string;
  agent: Agent | null;
  initialMessages: UIMessage[];
}) {
  const queryClient = useQueryClient();
  const composer = useRef<HTMLDivElement>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const { find } = getRouteApi("/_authenticated/chat").useSearch();

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        // The server keeps the history; only the new message and its conversation are sent.
        prepareSendMessagesRequest: async ({ id, messages }) => {
          const { data } = await supabase.auth.getSession();
          const last = messages.at(-1);
          const text = (last?.parts ?? [])
            .map((part) => (part.type === "text" ? part.text : ""))
            .join("");
          return {
            body: { threadId: id, text },
            headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
          };
        },
      }),
    [],
  );

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey });
    void queryClient.invalidateQueries({ queryKey: threadQuery(threadId).queryKey });
  }, [queryClient, threadId]);

  const { messages, sendMessage, status, stop, error, clearError } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
    onFinish: refresh,
    onError: refresh,
  });

  const busy = status === "submitted" || status === "streaming";
  const matches = matchingMessages(messages, find);

  // Typing stays in the message box: on open, after sending and once an answer ends.
  useEffect(() => {
    composer.current?.querySelector("textarea")?.focus();
  }, [status, threadId]);

  // The first-time setup can leave an opening message; it is sent once, then forgotten.
  useEffect(() => {
    if (initialMessages.length > 0) return;
    const key = firstMessageKey(threadId);
    const first = window.sessionStorage.getItem(key);
    if (!first) return;
    // Deferred so a development double-mount cancels the first attempt instead of losing it.
    const timer = window.setTimeout(() => {
      window.sessionStorage.removeItem(key);
      void sendMessage({ text: first });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId]);

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    if (error) clearError();
    window.__lovableEvents?.track?.("project.agent_message_sent", {});
    void sendMessage({ text: trimmed });
  };

  const handleSubmit = (message: PromptInputMessage) => send(message.text);

  const copy = async (message: UIMessage) => {
    try {
      await navigator.clipboard.writeText(messageText(message));
      toast.success("Answer copied");
    } catch {
      toast.error("Couldn't copy. Select the answer and copy it manually.");
    }
  };

  return (
    <PromptInputProvider>
      <div className="flex min-h-0 flex-1 flex-col">
        <WorkspaceConsole
          threadId={threadId}
          agentName={agentName}
          busy={busy}
          count={messages.length}
          matches={matches.length}
          toolsEnabled={canRunConversationTool(messages, busy)}
          onRun={send}
          contextOpen={contextOpen}
          onToggleContext={() => setContextOpen(!contextOpen)}
        />
        <div className="flex min-h-0 flex-1 flex-col-reverse xl:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Conversation className="min-h-0">
              <ConversationContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-8 sm:px-6">
                {messages.length === 0 ? (
                  <ConversationEmptyState className="py-10">
                    <AgentMark className="size-14" />
                    <div className="space-y-2">
                      <p className="eyebrow mb-3 text-[0.65rem]">One agent. Your command center.</p>
                      <h2 className="display text-display-m">What should we work on?</h2>
                      <p className="text-sm font-medium text-soft">You’re talking to {agentName}</p>
                      <p className="mx-auto max-w-md text-sm text-muted-foreground">
                        Ask anything, or start from one of these. This conversation is saved to your
                        account.
                      </p>
                    </div>
                    <ul className="mt-4 flex w-full max-w-md flex-col gap-2">
                      {STARTERS.map((starter) => (
                        <li key={starter}>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => send(starter)}
                            className="h-auto w-full justify-start whitespace-normal rounded-lg bg-card px-4 py-3 text-left text-sm text-soft hover:border-rule-bright hover:text-foreground"
                          >
                            {starter}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </ConversationEmptyState>
                ) : (
                  messages.map((message) => (
                    <Message
                      key={message.id}
                      id={`message-${message.id}`}
                      from={message.role}
                      className={
                        matches.includes(message.id)
                          ? "rounded-xl outline outline-2 outline-signal outline-offset-4"
                          : undefined
                      }
                    >
                      <p className="font-mono text-[0.6rem] uppercase tracking-widest text-muted-foreground group-[.is-user]:text-right">
                        {message.role === "user" ? "You" : agentName}
                      </p>
                      <MessageContent className="text-[0.95rem] leading-relaxed group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                        {message.parts.map((part, index) => {
                          if (part.type !== "text") return null;
                          return message.role === "assistant" ? (
                            <MessageResponse key={index}>{part.text}</MessageResponse>
                          ) : (
                            <p key={index} className="whitespace-pre-wrap break-words">
                              {part.text}
                            </p>
                          );
                        })}
                      </MessageContent>
                      <MessageActions className="group-[.is-user]:justify-end">
                        {message.role === "assistant" ? (
                          <MessageAction
                            label="Copy answer"
                            tooltip="Copy answer"
                            disabled={busy}
                            onClick={() => void copy(message)}
                          >
                            <Copy size={14} />
                          </MessageAction>
                        ) : (
                          <ReusePrompt text={messageText(message)} disabled={busy} />
                        )}
                      </MessageActions>
                    </Message>
                  ))
                )}
                {status === "submitted" ? (
                  <Message from="assistant">
                    <MessageContent>
                      <Shimmer>Thinking…</Shimmer>
                    </MessageContent>
                  </Message>
                ) : null}
                {error ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 px-4 py-3 text-sm text-destructive"
                  >
                    {error.message || "Something went wrong while answering. Try again."}
                  </p>
                ) : null}
              </ConversationContent>
              <ConversationScrollButton />
            </Conversation>

            <div ref={composer} className="mx-auto w-full max-w-3xl px-4 pb-5 sm:px-6">
              <PromptKits disabled={busy} />
              <PromptInput onSubmit={handleSubmit} className="workspace-composer bg-card">
                <PromptInputTextarea
                  autoFocus
                  aria-label="Message"
                  placeholder={`Message ${agentName}…`}
                  maxLength={MAX_MESSAGE_LENGTH}
                />
                <PromptInputFooter className="justify-between gap-3">
                  <DictationButton disabled={busy} />
                  <PromptInputSubmit status={status} onStop={stop} className="shrink-0" />
                </PromptInputFooter>
              </PromptInput>
              <p className="mt-2 text-center text-xs text-quiet">
                {agentName} can make mistakes. Check anything important.
              </p>
            </div>
          </div>
          {contextOpen ? (
            <AgentContext agent={agent} onClose={() => setContextOpen(false)} />
          ) : null}
        </div>
      </div>
    </PromptInputProvider>
  );
}
