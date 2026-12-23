import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { NO_ACTIVITY, activityByAgent, totalActivity } from "@/lib/agent-stats";

describe("agent activity", () => {
  const agents = [{ id: "nova" }, { id: "sage" }];

  it("shows each agent its own visitors and messages", () => {
    const byAgent = activityByAgent(agents, [
      { agentId: "sage", linkVisitorsWeek: 3, linkVisitorsTotal: 9, linkMessagesWeek: 5, linkMessagesTotal: 20, chatMessages: 4 },
    ]);
    expect(byAgent.get("sage")).toMatchObject({ linkVisitorsTotal: 9, linkMessagesTotal: 20, chatMessages: 4 });
    expect(byAgent.get("nova")).toEqual(NO_ACTIVITY);
  });

  it("counts messages from conversations without an agent for the first agent", () => {
    const byAgent = activityByAgent(agents, [
      { ...NO_ACTIVITY, agentId: "nova", chatMessages: 2 },
      { ...NO_ACTIVITY, agentId: null, chatMessages: 5 },
      { ...NO_ACTIVITY, agentId: "deleted", chatMessages: 1 },
    ]);
    expect(byAgent.get("nova")?.chatMessages).toBe(8);
    expect(byAgent.get("sage")?.chatMessages).toBe(0);
  });

  it("adds every agent up for the totals", () => {
    const byAgent = activityByAgent(agents, [
      { ...NO_ACTIVITY, agentId: "nova", linkVisitorsWeek: 2, linkMessagesWeek: 7 },
      { ...NO_ACTIVITY, agentId: "sage", linkVisitorsWeek: 1, linkMessagesWeek: 3 },
    ]);
    expect(totalActivity(byAgent.values())).toMatchObject({ linkVisitorsWeek: 3, linkMessagesWeek: 10 });
  });
});
