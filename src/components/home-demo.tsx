import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, CornerDownLeft } from "lucide-react";

import { AgentMark } from "@/components/chat/agent-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEMO_PER_VISITOR, MAX_DEMO_QUESTION, cleanDemoQuestion } from "@/lib/demo-shared";

const SAMPLES = [
  "What can a personal AI agent do for me?",
  "Give me a calmer way to start my mornings",
  "Explain inference in one paragraph",
];

/** One question, one streamed answer, no account: a taste of ai18z on the homepage. */
export function HomeDemo() {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  // Counts a visitor as having reached the demo the first time it is really on screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        window.__lovableEvents?.track?.("project.demo_viewed", {});
        watcher.disconnect();
      },
      { threshold: 0.4 },
    );
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  const ask = async (text: string, source: "typed" | "sample") => {
    const clean = cleanDemoQuestion(text);
    if (!clean || running.current) return;
    running.current = true;
    setBusy(true);
    setAsked(clean);
    setAnswer("");
    setError("");
    try {
      const response = await fetch("/api/public/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: clean }),
      });
      if (!response.ok || !response.body) {
        setError((await response.text().catch(() => "")) || "Something went wrong. Try again.");
        return;
      }
      window.__lovableEvents?.track?.("project.demo_question_asked", { source });
      setQuestion("");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setAnswer((current) => current + chunk);
      }
    } catch {
      setError("The answer was interrupted. Try asking again.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void ask(question, "typed");
  };

  return (
    <div ref={box} className="panel-shadow rounded-2xl border border-border bg-card p-5 sm:p-7">
      <form onSubmit={handleSubmit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <Input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={MAX_DEMO_QUESTION}
          aria-label="Your question for ai18z"
          placeholder="Ask ai18z anything…"
          className="h-12 min-w-0 rounded-full px-5"
        />
        <Button type="submit" size="lg" className="h-12 shrink-0" disabled={busy || !question.trim()}>
          {busy ? "Answering…" : "Ask"}
          <CornerDownLeft />
        </Button>
      </form>

      <ul className="mt-4 flex flex-wrap gap-2">
        {SAMPLES.map((sample) => (
          <li key={sample}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void ask(sample, "sample")}
              className="h-auto whitespace-normal py-1.5 text-left text-soft"
            >
              {sample}
            </Button>
          </li>
        ))}
      </ul>

      <div aria-live="polite" className="mt-6 min-h-28 border-t border-rule pt-6">
        {asked ? (
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
            <AgentMark className="size-9 shrink-0" />
            <div className="min-w-0">
              <p className="eyebrow break-words">{asked}</p>
              {answer ? (
                <p className="mt-3 whitespace-pre-wrap break-words leading-relaxed">{answer}</p>
              ) : busy ? (
                <p className="mt-3 text-muted-foreground">Thinking…</p>
              ) : null}
              {error ? (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              {!busy && (answer || error) ? (
                <Button asChild variant="link" className="mt-3 h-auto p-0">
                  <Link
                    to="/builder"
                    onClick={() =>
                      window.__lovableEvents?.track?.("project.build_agent_clicked", {
                        source: "home_demo",
                      })
                    }
                  >
                    Build an agent that answers your way <ArrowUpRight />
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Type a question or pick one above. The answer appears here as it’s written.
          </p>
        )}
      </div>
      <p className="mt-5 text-xs text-quiet">
        No account needed · up to {DEMO_PER_VISITOR} questions a day · AI can make mistakes.
      </p>
    </div>
  );
}
