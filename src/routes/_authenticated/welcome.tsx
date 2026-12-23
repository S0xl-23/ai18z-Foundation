import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AgentFields } from "@/components/chat/agent-fields";
import { AgentMark } from "@/components/chat/agent-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  agentErrorMessage,
  agentInputSchema,
  BLANK_AGENT,
  agentsQuery,
  createAgent,
  type AgentInput,
} from "@/lib/agents";
import { createThread, threadsQuery } from "@/lib/chat-queries";
import { MAX_MESSAGE_LENGTH, firstMessageKey } from "@/lib/chat-shared";
import { displayNameSchema, profileQuery, saveProfile } from "@/lib/profile";

const DESCRIPTION = "Set up your personal ai18z agent and start your first conversation.";

const STARTERS = [
  "Help me make a plan for my week",
  "Help me write a clear, friendly email",
  "Explain a tricky concept in simple terms",
];

const STEPS = ["About you", "Your agent", "First conversation"];

export const Route = createFileRoute("/_authenticated/welcome")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Set up your agent — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Set up your agent — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const [agents] = await Promise.all([
      context.queryClient.fetchQuery({ ...agentsQuery, staleTime: 0 }),
      context.queryClient.ensureQueryData(profileQuery),
    ]);
    // Setup only runs once; afterwards agents are managed from the chat.
    if (agents.length > 0) throw redirect({ to: "/chat", replace: true });
  },
  component: WelcomePage,
  errorComponent: () => (
    <p className="grid min-h-dvh place-items-center px-6 text-center text-muted-foreground">
      Setup couldn't be loaded. Reload the page to try again.
    </p>
  ),
  notFoundComponent: () => null,
});

function WelcomePage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [step, setStep] = useState(0);
  const [callName, setCallName] = useState(profile.displayName);
  const [agent, setAgent] = useState<AgentInput>(BLANK_AGENT);
  const [message, setMessage] = useState("");
  const agentName = agent.name.trim() || "your agent";

  const finish = useMutation({
    mutationFn: async () => {
      const name = displayNameSchema.parse(callName);
      if (name !== profile.displayName) {
        await saveProfile({ profile, displayName: name, avatarFile: null });
      }
      const created = await createAgent(agent);
      const threadId = await createThread(created.id);
      return { created, threadId };
    },
    onSuccess: async ({ created, threadId }) => {
      const first = message.trim();
      if (first) window.sessionStorage.setItem(firstMessageKey(threadId), first);
      queryClient.setQueryData(agentsQuery.queryKey, [created]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: profileQuery.queryKey }),
      ]);
      await navigate({ to: "/chat/$threadId", params: { threadId }, replace: true });
    },
    onError: (error) => toast.error(agentErrorMessage(error)),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 0) {
      const name = displayNameSchema.safeParse(callName);
      if (!name.success) return void toast.error("Enter the name your agent should use for you.");
      return setStep(1);
    }
    if (step === 1) {
      const parsed = agentInputSchema.safeParse(agent);
      if (!parsed.success) return void toast.error(agentErrorMessage(parsed.error));
      return setStep(2);
    }
    finish.mutate();
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-xl">
        <div className="mb-6 flex items-center gap-3">
          <AgentMark />
          <span className="wordmark text-xl">ai18z</span>
        </div>

        <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Setup steps">
          {STEPS.map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined}>
              <span
                className={`block h-1 rounded-full ${index <= step ? "bg-primary" : "bg-secondary"}`}
              />
              <span
                className={`mt-2 block text-xs ${index === step ? "font-medium text-foreground" : "text-quiet"}`}
              >
                {index + 1}. {label}
              </span>
            </li>
          ))}
        </ol>

        <form
          onSubmit={handleSubmit}
          className="grid gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8"
        >
          {step === 0 ? (
            <>
              <div className="space-y-2">
                <h1 className="display text-heading-l">
                  Welcome. What should your agent call you?
                </h1>
                <p className="text-sm text-muted-foreground">
                  Three quick steps and you’ll be chatting with an agent that fits you.
                </p>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="welcome-name">Your preferred name</Label>
                <Input
                  id="welcome-name"
                  value={callName}
                  maxLength={80}
                  autoFocus
                  required
                  onChange={(event) => setCallName(event.target.value)}
                />
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <div className="space-y-2">
                <h1 className="display text-heading-l">Make your agent your own</h1>
                <p className="text-sm text-muted-foreground">
                  Give it a name and pick how it talks. You can change this, or add more agents, any
                  time.
                </p>
              </div>
              <AgentFields
                idPrefix="welcome-agent"
                value={agent}
                onChange={setAgent}
                withInstructions={false}
              />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="space-y-2">
                <h1 className="display text-heading-l">Start your first conversation</h1>
                <p className="text-sm text-muted-foreground">
                  Tell {agentName} what you’d like help with, or pick an idea below.
                </p>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="welcome-message">Your first message</Label>
                <Textarea
                  id="welcome-message"
                  value={message}
                  rows={3}
                  maxLength={MAX_MESSAGE_LENGTH}
                  autoFocus
                  placeholder={`Ask ${agentName} anything…`}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </div>
              <ul className="flex flex-wrap gap-2">
                {STARTERS.map((starter) => (
                  <li key={starter}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto whitespace-normal py-1.5 text-left"
                      onClick={() => setMessage(starter)}
                    >
                      {starter}
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            {step > 0 ? (
              <Button
                type="button"
                variant="ghost"
                disabled={finish.isPending}
                onClick={() => setStep(step - 1)}
              >
                Back
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={finish.isPending}>
              {step < 2 ? "Continue" : finish.isPending ? "Setting up…" : "Start chatting"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
