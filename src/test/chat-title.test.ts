import { describe, expect, it } from "vitest";

import { DEFAULT_THREAD_TITLE, textFromParts, titleFromMessage } from "@/lib/chat-shared";

describe("conversation titles", () => {
  it("names a conversation after its first message on one line", () => {
    expect(titleFromMessage("  Plan my\n launch   thread ")).toBe("Plan my launch thread");
  });

  it("shortens long first messages to 60 characters", () => {
    const title = titleFromMessage("a".repeat(200));
    expect(title).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
  });

  it("keeps the default name when the message is blank", () => {
    expect(titleFromMessage("   ")).toBe(DEFAULT_THREAD_TITLE);
  });
});

describe("stored message parts", () => {
  it("reads only text parts", () => {
    expect(textFromParts([{ type: "text", text: "Hi" }, { type: "file" }, "x"])).toBe("Hi");
    expect(textFromParts(null)).toBe("");
  });
});
