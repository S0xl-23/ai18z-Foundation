import { describe, expect, it } from "vitest";

import { destinationFor } from "@/lib/sign-in-destination";

describe("where a visitor lands after signing in", () => {
  it("returns to the agent builder when that is the page they tried to open", () => {
    expect(destinationFor("/builder")).toBe("/builder");
  });

  it("returns to the wallet page when sign-in was started there", () => {
    expect(destinationFor("/wallet")).toBe("/wallet");
  });

  it("returns to the Community gallery when sign-in was started from any of its pages", () => {
    expect(destinationFor("/community")).toBe("/community");
    expect(destinationFor("/community/agent/abc")).toBe("/community");
    expect(destinationFor("/communityx")).toBe("/chat");
  });

  it("opens the chat for every other page, including look-alike or outside addresses", () => {
    expect(destinationFor("/chat")).toBe("/chat");
    expect(destinationFor("")).toBe("/chat");
    expect(destinationFor("/builders")).toBe("/chat");
    expect(destinationFor("https://example.com/builder")).toBe("/chat");
  });
});
