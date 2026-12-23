import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** One agent's activity: its public link (and website chat box) plus the owner's own chats. */
export type AgentActivity = {
  linkVisitorsWeek: number;
  linkVisitorsTotal: number;
  linkMessagesWeek: number;
  linkMessagesTotal: number;
  chatMessages: number;
};

export type ActivityRow = AgentActivity & { agentId: string | null };

export const NO_ACTIVITY: AgentActivity = {
  linkVisitorsWeek: 0,
  linkVisitorsTotal: 0,
  linkMessagesWeek: 0,
  linkMessagesTotal: 0,
  chatMessages: 0,
};

const add = (a: AgentActivity, b: AgentActivity): AgentActivity => ({
  linkVisitorsWeek: a.linkVisitorsWeek + b.linkVisitorsWeek,
  linkVisitorsTotal: a.linkVisitorsTotal + b.linkVisitorsTotal,
  linkMessagesWeek: a.linkMessagesWeek + b.linkMessagesWeek,
  linkMessagesTotal: a.linkMessagesTotal + b.linkMessagesTotal,
  chatMessages: a.chatMessages + b.chatMessages,
});

/**
 * Activity per agent. Messages in conversations with no agent, or with one that was deleted,
 * count for the account's first agent: the same rule that decides who answers them.
 */
export function activityByAgent(
  agents: readonly { id: string }[],
  rows: readonly ActivityRow[],
): Map<string, AgentActivity> {
  const result = new Map<string, AgentActivity>(agents.map((agent) => [agent.id, NO_ACTIVITY]));
  const first = agents[0]?.id;
  for (const row of rows) {
    const id = row.agentId && result.has(row.agentId) ? row.agentId : first;
    if (!id) continue;
    result.set(id, add(result.get(id) ?? NO_ACTIVITY, row));
  }
  return result;
}

export const totalActivity = (activity: Iterable<AgentActivity>): AgentActivity => {
  let total = NO_ACTIVITY;
  for (const item of activity) total = add(total, item);
  return total;
};

export const agentActivityQuery = queryOptions({
  queryKey: ["agents", "activity"],
  queryFn: async (): Promise<ActivityRow[]> => {
    const { data, error } = await supabase.rpc("agent_activity");
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      agentId: row.agent_id,
      linkVisitorsWeek: Number(row.link_visitors_week),
      linkVisitorsTotal: Number(row.link_visitors_total),
      linkMessagesWeek: Number(row.link_messages_week),
      linkMessagesTotal: Number(row.link_messages_total),
      chatMessages: Number(row.chat_messages),
    }));
  },
});
