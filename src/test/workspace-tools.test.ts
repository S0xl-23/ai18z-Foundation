import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import { canRunConversationTool, matchingMessages, messageText } from "@/lib/workspace-tools";

const messages: UIMessage[] = [
  { id: "user", role: "user", parts: [{ type: "text", text: "Compare the options" }] },
  {
    id: "agent",
    role: "assistant",
    parts: [
      { type: "text", text: "First OPTION" },
      { type: "text", text: "Second option" },
    ],
  },
];

describe("workspace conversation tools", () => {
  it("searches all text parts case-insensitively without hiding the transcript", () => {
    expect(matchingMessages(messages, "  option  ")).toEqual(["user", "agent"]);
    expect(matchingMessages(messages, "second")).toEqual(["agent"]);
    expect(matchingMessages(messages, "missing")).toEqual([]);
    expect(matchingMessages(messages, " ")).toEqual([]);
  });
  it("copies and reuses the complete textual message", () => {
    expect(messageText(messages[1]!)).toBe("First OPTION\nSecond option");
  });
  it("requires a completed answer and blocks tools while another answer is running", () => {
    expect(canRunConversationTool([], false)).toBe(false);
    expect(canRunConversationTool([messages[0]!], false)).toBe(false);
    expect(canRunConversationTool(messages, true)).toBe(false);
    expect(canRunConversationTool(messages, false)).toBe(true);
  });
});
