import { CornerDownLeft } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PREVIEW_PER_VISITOR } from "@/lib/community-shared";
import { MAX_SHARED_MESSAGE, SHARED_HISTORY, type SharedMessage } from "@/lib/shared-agent-shared";

/** A short try-out of a published agent, answered from what its creator shared. Nothing is saved. */
export function PreviewChat({
  listingId,
  name,
  greeting,
  starters,
}: {
  listingId: string;
  name: string;
  greeting: string;
  starters: readonly string[];
}) {
  const [messages, setMessages] = useState<SharedMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages]);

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
      const response = await fetch("/api/public/community-preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listingId, messages: sent.slice(-SHARED_HISTORY) }),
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

  return (
    <div className="rounded-2xl border border-border bg-card">
      <div ref={list} aria-live="polite" className="h-72 space-y-4 overflow-y-auto p-5">
        {greeting ? (
          <p className="max-w-[92%] whitespace-pre-wrap break-words leading-relaxed">{greeting}</p>
        ) : messages.length === 0 ? (
          <p className="pt-8 text-center text-sm text-muted-foreground">
            Ask {name} something to see how it answers.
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
                  className="max-w-full rounded-full border border-border bg-background px-3.5 py-1.5 text-left text-sm break-words transition-colors hover:border-rule-bright focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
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
      </div>
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t border-border p-3"
      >
        <Textarea
          value={draft}
          rows={1}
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
      <p className="px-5 pb-4 text-xs text-quiet">
        A preview: up to {PREVIEW_PER_VISITOR} messages a day, and nothing you write is saved.
      </p>
    </div>
  );
}
