import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Copy, Download, ExternalLink, Trash2, Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AgentsMessage, AgentsShell } from "@/components/agents/agents-shell";
import { AgentAdvanced, AgentFields } from "@/components/chat/agent-fields";
import { ForkNote } from "@/components/community/fork-note";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { agentExportFiles, exportFolderName } from "@/lib/agent-export";
import { myForksQuery, myListingsQuery } from "@/lib/community";
import { visibilityLabel } from "@/lib/community-shared";
import { downloadBlob, zipTextFiles } from "@/lib/download";
import { SHARED_PER_VISITOR, embedSnippet, publicAgentUrl } from "@/lib/shared-agent-shared";
import {
  NotEnoughCreditsError,
  creditsQuery,
  tierExtras,
  tierOf,
  tiersQuery,
  upgradeAgentTier,
  upgradeCost,
  type Tier,
} from "@/lib/credits";
import {
  agentErrorMessage,
  agentsQuery,
  deleteAgent,
  setAgentSharing,
  toAgentInput,
  updateAgent,
  type Agent,
  type AgentInput,
} from "@/lib/agents";

const DESCRIPTION = "Change this ai18z agent's name, tone, response length and instructions.";

export const Route = createFileRoute("/_authenticated/agents/$agentId_/settings")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Agent settings — ai18z" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Agent settings — ai18z" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    const agents = await context.queryClient.fetchQuery({ ...agentsQuery, staleTime: 0 });
    if (!agents.some((agent) => agent.id === params.agentId)) throw notFound();
    await Promise.all([
      context.queryClient.fetchQuery({ ...creditsQuery, staleTime: 0 }),
      context.queryClient.ensureQueryData(tiersQuery),
      context.queryClient.fetchQuery({ ...myForksQuery, staleTime: 0 }),
      context.queryClient.fetchQuery({ ...myListingsQuery, staleTime: 0 }),
    ]);
  },
  component: AgentSettingsPage,
  errorComponent: () => <AgentsMessage text="These settings couldn't be loaded. Try again in a moment." />,
  notFoundComponent: () => <AgentsMessage text="This agent doesn't exist or was deleted." />,
});

function AgentSettingsPage() {
  const { agentId } = Route.useParams();
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const agent = agents.find((item) => item.id === agentId);
  if (!agent) return <AgentsMessage text="This agent doesn't exist or was deleted." />;
  // Keyed so opening another agent starts from that agent's saved settings.
  return <SettingsForm key={agent.id} agent={agent} canDelete={agents.length > 1} />;
}

function SettingsForm({ agent, canDelete }: { agent: Agent; canDelete: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState<AgentInput>(toAgentInput(agent));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingTier, setConfirmingTier] = useState<string | null>(null);
  const { data: tiers } = useSuspenseQuery(tiersQuery);
  const { data: credits } = useSuspenseQuery(creditsQuery);
  const tier = tierOf(tiers, agent.tier);
  const { data: forks } = useSuspenseQuery(myForksQuery);
  const { data: listings } = useSuspenseQuery(myListingsQuery);
  const fork = forks.find((item) => item.agentId === agent.id);
  const listing = listings.find((item) => item.agentId === agent.id);

  const upgrade = useMutation({
    mutationFn: (to: Tier) => upgradeAgentTier(agent.id, to.tier),
    onSuccess: async (_, to) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: creditsQuery.queryKey }),
      ]);
      toast.success(`${agent.name} is now ${to.label}`);
    },
    onError: (error) =>
      toast.error(
        error instanceof NotEnoughCreditsError
          ? "You don't have enough credits for this tier yet."
          : "The tier couldn't be changed. No credits were spent.",
      ),
    onSettled: () => setConfirmingTier(null),
  });

  const save = useMutation({
    mutationFn: () => updateAgent(agent.id, form, tier),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey });
      toast.success(`${saved.name} is updated`);
    },
    onError: (error) => toast.error(agentErrorMessage(error)),
  });

  const share = useMutation({
    mutationFn: (shared: boolean) => setAgentSharing(agent.id, shared),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey });
      toast.success(saved.shareId ? "Public link is on" : "Public link is off");
    },
    onError: () => toast.error("Sharing couldn't be changed. Try again."),
  });
  const link = agent.shareId ? publicAgentUrl(agent.shareId) : "";
  const embedCode = agent.shareId ? embedSnippet(agent.shareId, agent.name) : "";
  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.error("It couldn't be copied. Select it and copy it by hand.");
    }
  };

  // The download is the saved agent, not unsaved edits, so it matches what answers on ai18z.
  const download = () => {
    try {
      const folder = exportFolderName(agent.name);
      downloadBlob(zipTextFiles(folder, agentExportFiles(agent)), `${folder}.zip`);
      window.__lovableEvents?.track?.("project.agent_downloaded", {});
      toast.success("Download started");
    } catch {
      toast.error("The download couldn't be made. Try again.");
    }
  };

  const remove = useMutation({
    mutationFn: () => deleteAgent(agent.id),
    onSuccess: async () => {
      await navigate({ to: "/agents", replace: true });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ["chat"] }),
      ]);
      toast.success("Agent deleted. Its conversations are kept.");
    },
    onError: () => toast.error("The agent couldn't be deleted. Try again."),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <AgentsShell>
      <div className="mx-auto max-w-2xl">
        <Button asChild variant="ghost" className="-ml-3">
          <Link to="/agents/$agentId" params={{ agentId: agent.id }}>
            <ArrowLeft />
            {agent.name}
          </Link>
        </Button>
        <p className="eyebrow mt-4">Settings</p>
        <h1 className="display text-display-m mt-4 break-words">{agent.name}</h1>
        {fork ? <ForkNote fork={fork} className="mt-3" /> : null}
        <p className="mt-3 text-sm text-muted-foreground">
          Changes apply to this agent’s next reply, in every conversation it has.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 grid gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8"
        >
          <AgentFields idPrefix="agent-settings" value={form} onChange={setForm} sizes={tier} />
          <div className="grid gap-5 border-t border-border pt-6">
            <div>
              <h2 className="font-medium">Advanced settings</h2>
              {tier.advanced ? null : (
                <p className="mt-2 text-sm text-muted-foreground">
                  Suggested questions for visitors, a fixed reply language and keeping {agent.name}{" "}
                  to one subject come with a higher tier.{" "}
                  <a href="#agent-tier" className="underline underline-offset-4 hover:text-foreground">
                    See tiers
                  </a>
                </p>
              )}
            </div>
            {tier.advanced ? (
              <AgentAdvanced
                idPrefix="agent-settings"
                value={form}
                onChange={setForm}
                deepThinking={tier.deepThinking}
              />
            ) : null}
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>

        <section
          className="mt-8 scroll-mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8"
          aria-labelledby="agent-tier"
        >
          <h2 id="agent-tier" className="text-lg font-medium">
            Tier: {tier.label}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {agent.name} answers up to {tier.dailyMessages.toLocaleString("en")} visitor messages a
            day and holds {tier.maxInstructions.toLocaleString("en")} characters of instructions
            and {tier.maxKnowledge.toLocaleString("en")} of knowledge. A higher tier raises all
            three, adds advanced settings, and is paid once with credits. You have {credits.balance.toLocaleString("en")}{" "}
            credits.{" "}
            <Link to="/credits" className="underline underline-offset-4 hover:text-foreground">
              Get credits
            </Link>
          </p>
          <ul className="mt-5 grid gap-3">
            {tiers.map((option) => {
              const cost = upgradeCost(tier, option);
              if (cost === null) return null;
              const confirming = confirmingTier === option.tier;
              return (
                <li
                  key={option.tier}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{option.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {option.dailyMessages.toLocaleString("en")} messages a day ·{" "}
                      {option.maxInstructions.toLocaleString("en")} instructions ·{" "}
                      {option.maxKnowledge.toLocaleString("en")} knowledge
                      {tierExtras(option) ? ` · ${tierExtras(option).toLowerCase()}` : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant={confirming ? "default" : "outline"}
                    disabled={upgrade.isPending || credits.balance < cost}
                    aria-label={
                      confirming
                        ? `Confirm ${option.label} for ${cost} credits`
                        : `Upgrade to ${option.label} for ${cost} credits`
                    }
                    onClick={() =>
                      confirming ? upgrade.mutate(option) : setConfirmingTier(option.tier)
                    }
                  >
                    {confirming ? `Confirm: spend ${cost}` : `${cost} credits`}
                  </Button>
                </li>
              );
            })}
          </ul>
          {tiers.every((option) => upgradeCost(tier, option) === null) ? (
            <p className="mt-4 text-sm text-muted-foreground">This agent is on the highest tier.</p>
          ) : null}
        </section>

        <section
          className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8"
          aria-labelledby="share-agent"
        >
          <h2 id="share-agent" className="text-lg font-medium">
            Use it outside ai18z
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Turn on a public link and anyone who has it can chat with {agent.name}, no account
            needed. You also get a chat box to paste into your own website. Visitors never see its instructions or your conversations, and their chats
            aren’t saved. It answers up to {tier.dailyMessages.toLocaleString("en")} messages a day outside ai18z,{" "}
            {SHARED_PER_VISITOR} per visitor.{" "}
            <Link to="/deploy" className="underline underline-offset-4 hover:text-foreground">
              Use it from your own server
            </Link>
          </p>
          {agent.shareId ? (
            <>
              <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <Input readOnly value={link} aria-label="Public link" onFocus={(e) => e.target.select()} />
                <Button type="button" variant="outline" onClick={() => void copy(link, "Link copied")}>
                  <Copy />
                  Copy
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <a href={link} target="_blank" rel="noopener">
                    <ExternalLink />
                    Open public page
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={share.isPending}
                  onClick={() => share.mutate(false)}
                >
                  Turn off link
                </Button>
              </div>

              <div className="mt-8 border-t border-border pt-6">
                <h3 className="font-medium">Try it live</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  This is the chat visitors get. Opening it here isn’t counted as a visit,
                  but messages you send are counted like a visitor’s and use today’s limit.
                </p>
                <iframe
                  src={`/embed/${agent.shareId}?preview=1`}
                  title={`Live chat with ${agent.name}`}
                  className="mt-4 h-[480px] w-full rounded-xl border border-border"
                />
              </div>

              <div className="mt-8 border-t border-border pt-6">
                <h3 className="font-medium">Put it on your own website</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Paste this code into your site’s page where the chat box should appear. Turning
                  off the link also turns off the chat box.
                </p>
                <Textarea
                  readOnly
                  rows={4}
                  value={embedCode}
                  aria-label="Website code"
                  className="mt-4 font-mono text-xs"
                  onFocus={(e) => e.target.select()}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3"
                  onClick={() => void copy(embedCode, "Code copied")}
                >
                  <Copy />
                  Copy code
                </Button>
              </div>
            </>
          ) : (
            <Button
              type="button"
              className="mt-5"
              disabled={share.isPending}
              onClick={() => share.mutate(true)}
            >
              Turn on public link
            </Button>
          )}
        </section>

        <section
          className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8"
          aria-labelledby="publish-agent"
        >
          <h2 id="publish-agent" className="text-lg font-medium">
            Publish to Community
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {listing
              ? `${listing.name} is in the Community gallery (${visibilityLabel(listing.visibility).toLowerCase()}, version ${listing.version}). Changes you save here reach the gallery only when you publish a new version.`
              : `Share ${agent.name} in the gallery so others can try it and fork their own copy, with credit to you. You choose what is shared; your conversations never are.`}
          </p>
          <Button asChild className="mt-5" variant={listing ? "outline" : "default"}>
            <Link to="/agents/$agentId/publish" params={{ agentId: agent.id }}>
              <Upload />
              {listing ? "Manage or publish a new version" : "Publish to Community"}
            </Link>
          </Button>
        </section>

        <section
          className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8"
          aria-labelledby="download-agent"
        >
          <h2 id="download-agent" className="text-lg font-medium">
            Run it on your own server
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Download {agent.name} as a folder: its character, a small server with a chat page and
            an API, and setup notes. It runs without ai18z and has no daily limits. The language
            model isn’t in the download: you connect your own model provider, or a model running
            on your machine. Save your changes first; the download holds the saved agent.{" "}
            <Link
              to="/deploy"
              hash="self-host"
              className="underline underline-offset-4 hover:text-foreground"
            >
              How to run it
            </Link>
          </p>
          <ul className="mt-4 flex flex-wrap gap-2 font-mono text-xs text-soft">
            {agentExportFiles(agent).map((file) => (
              <li key={file.path} className="rounded-full border border-border px-3 py-1">
                {file.path}
              </li>
            ))}
          </ul>
          <Button type="button" className="mt-5" onClick={download}>
            <Download />
            Download agent
          </Button>
        </section>

        <section className="mt-8 rounded-2xl border border-border p-6 sm:p-8" aria-labelledby="delete-agent">
          <h2 id="delete-agent" className="text-lg font-medium">
            Delete this agent
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {canDelete
              ? "Its conversations are kept and answered by your first agent from then on."
              : "This is your only agent. Build another one before deleting it."}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-5 text-destructive hover:text-destructive"
            disabled={!canDelete || remove.isPending}
            onClick={() => (confirmingDelete ? remove.mutate() : setConfirmingDelete(true))}
          >
            <Trash2 />
            {confirmingDelete ? "Confirm delete" : "Delete agent"}
          </Button>
        </section>
      </div>
    </AgentsShell>
  );
}
