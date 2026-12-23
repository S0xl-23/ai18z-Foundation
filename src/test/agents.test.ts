import { describe, expect, it } from "vitest";

import {
  ALL_AGENTS,
  buildExportInstructions,
  buildInstructions,
  buildSharedInstructions,
  filterThreads,
  type ThreadFilter,
} from "@/lib/chat-shared";

describe("agent instructions", () => {
  const agent = { name: "Nova", tone: "direct", responseLength: "short", instructions: "" };

  it("uses the agent's name, tone and response length", () => {
    const text = buildInstructions(agent, "");
    expect(text).toContain("You are Nova,");
    expect(text).toContain("blunt and matter-of-fact");
    expect(text).toContain("Keep answers short");
    expect(text).not.toContain("thorough, detailed");
  });

  it("tells the agent the person's preferred name", () => {
    expect(buildInstructions(agent, " Sam ")).toContain("prefers to be called Sam.");
    expect(buildInstructions(agent, "  ")).not.toContain("prefers to be called");
  });

  it("adds the person's own instructions", () => {
    const text = buildInstructions({ ...agent, instructions: "Always answer in French." }, "");
    expect(text).toContain("Always answer in French.");
  });

  it("falls back to the default agent for conversations without one", () => {
    const text = buildInstructions(null, "");
    expect(text).toContain("You are ai18z,");
    expect(text).toContain("warm, encouraging");
    expect(text).toContain("balanced answers");
  });
});

describe("finding conversations", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  const threads = [
    { id: "a", title: "Trip to Lisbon", updatedAt: "2026-12-02T09:00:00Z", agentId: "nova" },
    { id: "b", title: "Weekly plan", updatedAt: "2026-11-28T09:00:00Z", agentId: "sage" },
    { id: "c", title: "Old notes", updatedAt: "2026-10-01T09:00:00Z", agentId: null },
  ];
  const base: ThreadFilter = { q: "", agent: ALL_AGENTS, when: "any", messageMatches: null, now };
  const ids = (filter: Partial<ThreadFilter>) =>
    filterThreads(threads, { ...base, ...filter }).map((thread) => thread.id);

  it("shows everything without filters", () => {
    expect(ids({})).toEqual(["a", "b", "c"]);
  });

  it("matches titles regardless of case", () => {
    expect(ids({ q: "  lisBON " })).toEqual(["a"]);
  });

  it("also shows conversations whose messages match", () => {
    expect(ids({ q: "lisbon", messageMatches: new Set(["c"]) })).toEqual(["a", "c"]);
  });

  it("filters by agent", () => {
    expect(ids({ agent: "sage" })).toEqual(["b"]);
  });

  it("filters by how recently a conversation was active", () => {
    expect(ids({ when: "day" })).toEqual(["a"]);
    expect(ids({ when: "week" })).toEqual(["a", "b"]);
    expect(ids({ when: "month" })).toEqual(["a", "b"]);
  });

  it("combines search with filters", () => {
    expect(ids({ q: "plan", agent: "nova" })).toEqual([]);
  });
});

describe("agent knowledge", () => {
  const agent = { name: "Juno", tone: "direct", responseLength: "short", instructions: "" };

  it("gives the agent its owner's facts, wherever it answers", () => {
    const withFacts = { ...agent, knowledge: "Shipping costs 4.90." };
    for (const build of [
      () => buildInstructions(withFacts, ""),
      () => buildSharedInstructions(withFacts),
      () => buildExportInstructions(withFacts),
    ]) {
      expect(build()).toContain("Shipping costs 4.90.");
      expect(build()).toContain("say you don't have that information instead of guessing");
    }
  });

  it("says nothing about knowledge when there is none", () => {
    expect(buildInstructions(agent, "")).not.toContain("facts and notes");
    expect(buildSharedInstructions({ ...agent, knowledge: "  " })).not.toContain("facts and notes");
  });
});
