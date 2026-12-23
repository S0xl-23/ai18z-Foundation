import { describe, expect, it } from "vitest";
import { MAX_MESSAGE_LENGTH, appendDictation } from "@/lib/chat-shared";

import { buildInstructions, buildMemory, resolveAgent } from "@/lib/chat-shared";

describe("which agent answers", () => {
  const agents = [{ id: "nova" }, { id: "sage" }];

  it("uses the conversation's own agent", () => {
    expect(resolveAgent("sage", agents)?.id).toBe("sage");
  });

  it("uses the person's first agent, not the default, when a conversation has none", () => {
    expect(resolveAgent(null, agents)?.id).toBe("nova");
    expect(resolveAgent("deleted", agents)?.id).toBe("nova");
  });

  it("falls back to the default only when the account has no agent", () => {
    expect(resolveAgent(null, [])).toBeNull();
  });
});

describe("what an agent remembers", () => {
  const memory = [
    { conversation: "Trip to Lisbon", role: "user", text: "My flight is on  May 3." },
    { conversation: "Trip to Lisbon", role: "assistant", text: "Noted: May 3." },
  ];

  it("reminds the agent of earlier replies, in order", () => {
    const text = buildMemory(memory);
    expect(text).toContain("[Trip to Lisbon] Person: My flight is on May 3.");
    expect(text).toContain("[Trip to Lisbon] You: Noted: May 3.");
    expect(text.indexOf("Person:")).toBeLessThan(text.indexOf("You:"));
  });

  it("shortens long messages and skips empty ones", () => {
    const text = buildMemory([
      { conversation: "A", role: "user", text: "x".repeat(900) },
      { conversation: "B", role: "assistant", text: "   " },
    ]);
    expect(text).toContain("…");
    expect(text).not.toContain("x".repeat(401));
    expect(text).not.toContain("[B]");
  });

  it("adds memory to the agent's instructions only when there is some", () => {
    const agent = { name: "Nova", tone: "direct", responseLength: "short", instructions: "" };
    expect(buildInstructions(agent, "", memory)).toContain("Noted: May 3.");
    expect(buildInstructions(agent, "", [])).not.toContain("You remember");
  });
});

describe("speaking a message", () => {
  it("adds spoken words after what is already typed", () => {
    expect(appendDictation("Plan my trip. ", " Leave on Friday ")).toBe(
      "Plan my trip. Leave on Friday",
    );
    expect(appendDictation("", "Hello there")).toBe("Hello there");
  });

  it("keeps the typed text when nothing was heard", () => {
    expect(appendDictation("Draft", "   ")).toBe("Draft");
  });

  it("never grows a message past the limit", () => {
    expect(appendDictation("a".repeat(MAX_MESSAGE_LENGTH), "more")).toHaveLength(
      MAX_MESSAGE_LENGTH,
    );
  });
});

describe("agent personality", () => {
  it("tells the model to answer as the person's agent, in the character they wrote", () => {
    const text = buildInstructions(
      {
        name: "Captain",
        tone: "playful",
        responseLength: "short",
        instructions: "Talk like a pirate.",
      },
      "Sam",
    );
    expect(text).toContain("You are Captain");
    expect(text).toContain("stay in this character");
    expect(text).toContain("Talk like a pirate.");
    expect(text).toContain("prefers to be called Sam");
  });
});
