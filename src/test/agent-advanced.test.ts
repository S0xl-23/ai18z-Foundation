import { describe, expect, it } from "vitest";

import { BLANK_AGENT, advancedValues, agentSchemaFor } from "@/lib/agents";
import {
  buildExportInstructions,
  buildInstructions,
  buildSharedInstructions,
  cleanStarters,
  reasoningEffort,
} from "@/lib/chat-shared";
import { shortAddress } from "@/lib/credits-shared";
import { BASIC_TIER, tierExtras, type Tier } from "@/lib/credits";

const persona = {
  name: "Juno",
  tone: "friendly",
  responseLength: "balanced",
  instructions: "",
  replyLanguage: "Spanish",
  focus: "Orders and shipping",
  offTopicReply: "I only help with orders.",
};
const pro: Tier = { ...BASIC_TIER, tier: "pro", rank: 1, advanced: true };
const max: Tier = { ...pro, tier: "max", rank: 2, deepThinking: true };
const filled = {
  ...BLANK_AGENT,
  name: "Juno",
  starters: [" Where is my order? ", "", "Returns?"],
  replyLanguage: "Spanish",
  focus: "Orders",
  offTopicReply: "Only orders.",
  deepThinking: true,
};

describe("advanced settings in an agent's instructions", () => {
  it("tells the agent its reply language, subject and off-topic reply everywhere it answers", () => {
    for (const text of [
      buildInstructions(persona, ""),
      buildSharedInstructions(persona),
      buildExportInstructions(persona),
    ]) {
      expect(text).toContain("Always answer in Spanish");
      expect(text).toContain("Only help with this subject: Orders and shipping.");
      expect(text).toContain("reply with exactly this instead: I only help with orders.");
    }
  });

  it("adds nothing when no advanced setting is filled in", () => {
    const plain = { ...persona, replyLanguage: "", focus: "", offTopicReply: "" };
    expect(buildSharedInstructions(plain)).not.toContain("set these rules");
  });
});

describe("what a tier lets an owner save", () => {
  it("writes no advanced setting for a Basic agent", () => {
    expect(advancedValues(filled, BASIC_TIER)).toEqual({});
  });

  it("writes the advanced settings on Pro, and deeper thinking only on Max", () => {
    const values = agentSchemaFor(pro).parse(filled);
    expect(advancedValues(values, pro)).toEqual({
      starters: ["Where is my order?", "Returns?"],
      reply_language: "Spanish",
      focus: "Orders",
      off_topic_reply: "Only orders.",
    });
    expect(advancedValues(values, max)).toMatchObject({ deep_thinking: true });
  });

  it("keeps at most four suggested questions", () => {
    expect(cleanStarters(["a", "b", "c", "d", "e"])).toEqual(["a", "b", "c", "d"]);
  });

  it("thinks harder only when deeper thinking is on", () => {
    expect(reasoningEffort(false)).toBe("low");
    expect(reasoningEffort(true)).toBe("medium");
  });

  it("names what each tier adds", () => {
    expect(tierExtras(BASIC_TIER)).toBe("");
    expect(tierExtras(max)).toBe("Advanced settings, Deeper thinking");
  });
});

describe("wallet addresses in the burn list", () => {
  it("shows the first and last four characters", () => {
    expect(shortAddress("eKJLLykfh1ZMAA9NuqLAiyhYH2ki5npWLXro2tYd18z")).toBe("eKJL…d18z");
  });
});
