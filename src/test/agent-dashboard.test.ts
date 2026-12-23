import { describe, expect, it } from "vitest";

import { threadsForAgent } from "@/lib/chat-shared";

describe("an agent's conversation history", () => {
  const agents = [{ id: "nova" }, { id: "sage" }];
  const threads = [
    { id: "a", agentId: "nova" },
    { id: "b", agentId: "sage" },
    { id: "c", agentId: null },
    { id: "d", agentId: "deleted-agent" },
  ];

  it("lists only the conversations that agent answers", () => {
    expect(threadsForAgent("sage", agents, threads).map((t) => t.id)).toEqual(["b"]);
  });

  it("gives conversations with no agent, or a deleted one, to the first agent", () => {
    expect(threadsForAgent("nova", agents, threads).map((t) => t.id)).toEqual(["a", "c", "d"]);
  });
});
