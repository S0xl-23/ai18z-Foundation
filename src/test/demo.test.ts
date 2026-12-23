import { describe, expect, it } from "vitest";

import { MAX_DEMO_QUESTION, cleanDemoQuestion } from "@/lib/demo-shared";

describe("homepage demo question", () => {
  it("tidies a question into one line", () => {
    expect(cleanDemoQuestion("  What\n is   inference? ")).toBe("What is inference?");
  });

  it("refuses empty, non-text and over-long questions", () => {
    expect(cleanDemoQuestion("   ")).toBeNull();
    expect(cleanDemoQuestion(42)).toBeNull();
    expect(cleanDemoQuestion("a".repeat(MAX_DEMO_QUESTION + 1))).toBeNull();
    expect(cleanDemoQuestion("a".repeat(MAX_DEMO_QUESTION))).not.toBeNull();
  });
});
