import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AgentAbilities, AgentFields } from "@/components/chat/agent-fields";
import { AgentMark } from "@/components/chat/agent-mark";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AGENT_EXAMPLES } from "@/lib/agent-examples";
import {
  BLANK_AGENT,
  agentErrorMessage,
  agentsQuery,
  createAgent,
  setAgentSharing,
  type AgentInput,
} from "@/lib/agents";
import { createThread, threadsQuery } from "@/lib/chat-queries";
import { MAX_AGENT_INSTRUCTIONS } from "@/lib/chat-shared";

const DESCRIPTION = "Write your agent's instructions and save it to chat with it in ai18z.";

export const Route = createFileRoute("/_authenticated/builder")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Build an agent — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Build an agent — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BuilderPage,
});

function BuilderPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [agent, setAgent] = useState<AgentInput>(BLANK_AGENT);
  const [deploy, setDeploy] = useState(false);

  const save = useMutation({
    mutationFn: async () => {
      const created = await createAgent(agent);
      const threadId = await createThread(created.id);
      // The agent is saved either way; if the link can't be turned on it can be from settings.
      const shared = deploy
        ? await setAgentSharing(created.id, true).then(() => true, () => false)
        : false;
      return { created, threadId, shared };
    },
    onSuccess: async ({ created, threadId, shared }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: threadsQuery.queryKey }),
      ]);
      if (deploy) {
        if (shared) toast.success(`${created.name} is saved and its public link is on`);
        else toast.error(`${created.name} is saved, but its public link couldn't be turned on. Try it here.`);
        await navigate({ to: "/agents/$agentId/settings", params: { agentId: created.id } });
        return;
      }
      toast.success(`${created.name} is saved and ready`);
      await navigate({ to: "/chat/$threadId", params: { threadId } });
    },
    onError: (error) => toast.error(agentErrorMessage(error)),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <main className="min-h-dvh bg-background px-4 py-10 text-foreground">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AgentMark />
            <span className="wordmark text-xl">ai18z</span>
          </div>
          <Button asChild variant="ghost">
            <Link to="/agents">
              <ArrowLeft />
              Your agents
            </Link>
          </Button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8"
        >
          <div className="space-y-2">
            <h1 className="display text-heading-l">Build an agent</h1>
            <p className="text-sm text-muted-foreground">
              Name it, tell it how to help you, and save. It answers in its own conversations and
              remembers what you talked about in earlier ones.
            </p>
          </div>

          <AgentFields
            idPrefix="builder-agent"
            value={agent}
            onChange={setAgent}
            withInstructions={false}
          />

          <div className="grid gap-2">
            <Label htmlFor="builder-instructions">Instructions</Label>
            <Textarea
              id="builder-instructions"
              value={agent.instructions}
              rows={8}
              required
              maxLength={MAX_AGENT_INSTRUCTIONS}
              placeholder="Describe what this agent is for and how it should answer."
              onChange={(event) => setAgent({ ...agent, instructions: event.target.value })}
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Start from a ready-made agent (sets tone and length too):</span>
              {AGENT_EXAMPLES.map((example) => (
                <Button
                  key={example.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setAgent({
                      ...agent,
                      instructions: example.text,
                      tone: example.tone,
                      responseLength: example.responseLength,
                    })
                  }
                >
                  {example.label}
                </Button>
              ))}
              <span className="ml-auto text-xs text-quiet">
                {agent.instructions.length} / {MAX_AGENT_INSTRUCTIONS}
              </span>
            </div>
          </div>

          <AgentAbilities idPrefix="builder-agent" value={agent} onChange={setAgent} />

          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-border p-4">
            <Checkbox
              id="builder-deploy"
              checked={deploy}
              onCheckedChange={(checked) => setDeploy(checked === true)}
              className="mt-0.5"
            />
            <div className="min-w-0">
              <Label htmlFor="builder-deploy">Make it usable outside ai18z</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                Gives it a public chat page anyone can open without an account, and a chat box for
                your own website. You can turn this off at any time.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending
                ? "Saving…"
                : deploy
                  ? "Save agent and get its link"
                  : "Save agent and start chatting"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
