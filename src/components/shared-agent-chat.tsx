import { ArrowUpRight, CornerDownLeft } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { AgentMark } from "@/components/chat/agent-mark";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { AGENT_BUILDER_URL, AGENT_SITE_ORIGIN, MAX_SHARED_MESSAGE, SHARED_HISTORY, type SharedMessage } from "@/lib/shared-agent-shared";

/**
 * A visitor's chat with a shared agent. The public page shows it full size; `embedded` is the
 * compact version shown inside a frame on someone else's site, where it fills the frame, scrolls
 * inside itself and opens ai18z links in a new tab instead of inside the frame.
 */
export function SharedAgentChat({
  shareId,
  name,
  greeting = "",
  starters = [],
  embedded = false,
  countVisit = true,
}: {
  shareId: string;
  name: string;
  /** What the agent says before the visitor writes anything; shown, never sent. */
  greeting?: string;
  /** Questions the owner suggests; tapping one sends it. */
  starters?: readonly string[];
  embedded?: boolean;
  /** Off for the owner's own preview, so they don't show up as a visitor. */
  countVisit?: boolean;
}) {
  const [messages, setMessages] = useState<SharedMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!countVisit) return;
    void fetch("/api/public/agent-visit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ shareId }),
      keepalive: true,
    }).catch(() => undefined);
  }, [shareId, countVisit]);

  useEffect(() => {
    if (messages.length === 0) return;
    // Inside a frame, scrollIntoView would also scroll the site around it.
    if (embedded) list.current?.scrollTo({ top: list.current.scrollHeight });
    else end.current?.scrollIntoView({ block: "end" });
  }, [messages, embedded]);

  const send = async (suggested?: string) => {
    const text = (suggested ?? draft).trim();
    if (!text || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    const sent: SharedMessage[] = [...messages, { role: "user", text }];
    setMessages(sent);
    setDraft("");
    try {
      const response = await fetch("/api/public/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ shareId, messages: sent.slice(-SHARED_HISTORY) }),
      });
      if (!response.ok || !response.body) {
        setError((await response.text().catch(() => "")) || "Something went wrong. Try again.");
        // The unanswered message goes back to the box so nothing typed is lost.
        setMessages(messages);
        setDraft(text);
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let reply = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        setMessages([...sent, { role: "assistant", text: reply }]);
      }
    } catch {
      setError("The answer was interrupted. Try sending your message again.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send();
  };
  const handleKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send();
  };

  const waiting = busy && messages.at(-1)?.role === "user";
  const newTab = embedded ? ({ target: "_blank", rel: "noopener" } as const) : {};

  return (
    <div
      className={cn(
        "flex flex-col bg-background text-foreground",
        embedded ? "h-dvh" : "min-h-dvh",
      )}
    >
      <header className="border-b border-border">
        <div
          className={cn(
            "mx-auto grid w-full max-w-2xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3",
            embedded ? "px-3 py-2" : "px-4 py-3",
          )}
        >
          <AgentMark className={cn("shrink-0", embedded ? "size-7" : "size-9")} />
          <div className="min-w-0">
            <h1 className={cn("truncate font-medium", embedded ? "text-base" : "text-lg")}>
              {name}
            </h1>
            {embedded ? null : <p className="eyebrow truncate">An agent built on ai18z</p>}
          </div>
          <Button asChild variant="outline" size="sm">
            <a
              href={AGENT_BUILDER_URL}
              {...newTab}
              onClick={() =>
                window.__lovableEvents?.track?.("project.build_agent_clicked", {
                  source: embedded ? "embedded_agent" : "shared_agent",
                })
              }
            >
              Build your own <ArrowUpRight />
            </a>
          </Button>
        </div>
      </header>

      <main
        className={cn(
          "mx-auto flex w-full max-w-2xl flex-1 flex-col",
          embedded ? "min-h-0 px-3" : "px-4",
        )}
      >
        <div
          ref={list}
          aria-live="polite"
          className={cn("flex-1 space-y-5", embedded ? "min-h-0 overflow-y-auto py-4" : "py-6")}
        >
          {greeting ? (
            <p className="max-w-[92%] whitespace-pre-wrap break-words leading-relaxed">{greeting}</p>
          ) : messages.length === 0 ? (
            <p className={cn("text-center text-muted-foreground", embedded ? "pt-6" : "pt-10")}>
              Say hello to {name}. Ask it anything.
            </p>
          ) : null}
          {messages.length === 0 && starters.length > 0 ? (
            <ul aria-label="Suggested questions" className="flex flex-wrap gap-2">
              {starters.map((starter) => (
                <li key={starter} className="min-w-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void send(starter)}
                    className="max-w-full rounded-full border border-border bg-card px-3.5 py-1.5 text-left text-sm break-words transition-colors hover:border-rule-bright focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
                  >
                    {starter}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {messages.map((message, index) =>
            message.role === "user" ? (
              <p
                key={index}
                className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-primary px-4 py-2.5 text-primary-foreground"
              >
                {message.text}
              </p>
            ) : (
              <p key={index} className="max-w-[92%] whitespace-pre-wrap break-words leading-relaxed">
                {message.text}
              </p>
            ),
          )}
          {waiting ? <p className="text-muted-foreground">Thinking…</p> : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div ref={end} />
        </div>

        <form
          onSubmit={handleSubmit}
          className={cn(
            "grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 bg-background pt-2",
            embedded ? "pb-2" : "sticky bottom-0 pb-3",
          )}
        >
          <Textarea
            value={draft}
            rows={embedded ? 1 : 2}
            maxLength={MAX_SHARED_MESSAGE}
            aria-label={`Message ${name}`}
            placeholder={`Message ${name}…`}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKey}
          />
          <Button type="submit" size="icon" disabled={busy || !draft.trim()} aria-label="Send">
            <CornerDownLeft />
          </Button>
        </form>
        <p
          className={cn(
            "flex flex-wrap items-center justify-center gap-x-2 text-xs text-quiet",
            embedded ? "pb-2" : "pb-4",
          )}
        >
          <a href={AGENT_SITE_ORIGIN} {...newTab} className="inline-flex items-center" aria-label="ai18z home">
            <BrandLogo />
          </a>
          <span>{name} can make mistakes. This chat isn’t saved.</span>
        </p>
      </main>
    </div>
  );
}
