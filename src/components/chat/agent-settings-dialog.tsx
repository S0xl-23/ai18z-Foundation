import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  agentErrorMessage,
  BLANK_AGENT,
  agentsQuery,
  createAgent,
  toAgentInput,
  deleteAgent,
  updateAgent,
  type Agent,
  type AgentInput,
} from "@/lib/agents";
import { displayNameSchema, profileQuery, saveProfile, type Profile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { tierOf, tiersQuery } from "@/lib/credits";
import { AgentFields } from "./agent-fields";

const NEW = "new";
const BLANK = BLANK_AGENT;
const toInput = toAgentInput;

export function AgentSettingsDialog({
  open,
  onOpenChange,
  agents,
  profile,
  initialAgentId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agents: Agent[];
  profile: Profile;
  /** The agent to show first, usually the one in the open conversation. */
  initialAgentId: string | null;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string>(NEW);
  const [form, setForm] = useState<AgentInput>(BLANK);
  const [callName, setCallName] = useState(profile.displayName);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const current = agents.find((agent) => agent.id === selected) ?? null;

  const show = (agent: Agent | null) => {
    setSelected(agent?.id ?? NEW);
    setForm(agent ? toInput(agent) : BLANK);
    setConfirmingDelete(false);
  };

  // Each time the panel opens it starts from the saved settings.
  useEffect(() => {
    if (!open) return;
    const first = agents.find((agent) => agent.id === initialAgentId) ?? agents[0] ?? null;
    show(first);
    setCallName(profile.displayName);
    // Only when opening; later edits must not be reset by a background refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // An agent on a higher tier keeps its longer limits here too.
  const { data: tiers } = useQuery(tiersQuery);
  const sizes = tierOf(tiers ?? [], current?.tier ?? "basic");

  const save = useMutation({
    mutationFn: async () => {
      const name = displayNameSchema.parse(callName);
      const agent = current ? await updateAgent(current.id, form, sizes) : await createAgent(form);
      if (name !== profile.displayName) {
        await saveProfile({ profile, displayName: name, avatarFile: null });
      }
      return agent;
    },
    onSuccess: async (agent) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: profileQuery.queryKey }),
      ]);
      show(agent);
      toast.success(current ? "Agent settings saved" : `${agent.name} is ready`);
    },
    onError: (error) => toast.error(agentErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteAgent(id),
    onSuccess: async (_, id) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: agentsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ["chat"] }),
      ]);
      show(agents.find((agent) => agent.id !== id) ?? null);
      toast.success("Agent deleted. Its conversations are kept.");
    },
    onError: () => toast.error("The agent couldn't be deleted. Try again."),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Agent settings</DialogTitle>
          <DialogDescription>
            Shape how each agent talks to you, or make a new one. Changes apply to its next reply.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
          <div className="grid content-start gap-1">
            <p className="eyebrow pb-1">Your agents</p>
            <ul className="flex flex-wrap gap-1 sm:grid">
              {agents.map((agent) => (
                <li key={agent.id} className="min-w-0">
                  <button
                    type="button"
                    aria-current={agent.id === selected}
                    onClick={() => show(agent)}
                    className={cn(
                      "w-full truncate rounded-md px-3 py-2 text-left text-sm text-soft transition-colors hover:bg-secondary",
                      agent.id === selected && "bg-secondary font-medium text-foreground",
                    )}
                  >
                    {agent.name}
                  </button>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant={selected === NEW ? "secondary" : "outline"}
              size="sm"
              className="mt-2 justify-start"
              onClick={() => show(null)}
            >
              <Plus />
              New agent
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="grid min-w-0 gap-5">
            <h3 className="text-sm font-medium text-muted-foreground">
              {current ? `Editing ${current.name}` : "Create a new agent"}
            </h3>
            <AgentFields idPrefix="settings-agent" value={form} onChange={setForm} sizes={sizes} />
            <div className="grid gap-1.5 border-t border-border pt-5">
              <Label htmlFor="settings-call-name">Your preferred name</Label>
              <Input
                id="settings-call-name"
                value={callName}
                maxLength={80}
                required
                onChange={(event) => setCallName(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                What your agents call you. It is also your profile name.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {current && agents.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={remove.isPending}
                  onClick={() =>
                    confirmingDelete ? remove.mutate(current.id) : setConfirmingDelete(true)
                  }
                >
                  <Trash2 />
                  {confirmingDelete ? "Confirm delete" : "Delete agent"}
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : current ? "Save changes" : "Create agent"}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
