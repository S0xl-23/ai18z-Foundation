import { describe, expect, it } from "vitest";

import {
  changeLabels,
  cleanTags,
  compareVersions,
  isVersion,
  listingSchema,
  nextVersion,
  usernameSchema,
} from "@/lib/community-shared";

describe("published agent versions", () => {
  it("accepts versions like 1.0 and 1.2.1 and nothing else", () => {
    expect(isVersion("1.0")).toBe(true);
    expect(isVersion("1.2.1")).toBe(true);
    expect(isVersion("1")).toBe(false);
    expect(isVersion("v1.0")).toBe(false);
    expect(isVersion("1.0-beta")).toBe(false);
  });

  it("orders versions by number, not by text", () => {
    expect(compareVersions("1.10", "1.9")).toBeGreaterThan(0);
    expect(compareVersions("1.0", "1.1")).toBeLessThan(0);
    expect(compareVersions("1.0", "1.0.1")).toBeLessThan(0);
    expect(compareVersions("2.0", "2.0")).toBe(0);
  });

  it("suggests the next version for an update", () => {
    expect(nextVersion("1.0")).toBe("1.1");
    expect(nextVersion("1.4.2")).toBe("1.5");
    expect(nextVersion("nonsense")).toBe("1.0");
  });

  it("describes what changed in words and skips unknown parts", () => {
    expect(changeLabels(["instructions", "knowledge", "mystery"])).toEqual(["Instructions", "Knowledge"]);
  });
});

describe("creator usernames", () => {
  it("allows 3 to 24 lowercase letters, numbers or underscores", () => {
    expect(usernameSchema.parse(" Ada_99 ")).toBe("ada_99");
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("has space").success).toBe(false);
    expect(usernameSchema.safeParse("a".repeat(25)).success).toBe(false);
  });

  it("refuses names that would pass for ai18z itself", () => {
    expect(usernameSchema.safeParse("ai18z").success).toBe(false);
    expect(usernameSchema.safeParse("Admin").success).toBe(false);
  });
});

describe("publishing details", () => {
  it("turns typed tags into at most five short, unique labels", () => {
    expect(cleanTags("Customer Support, FAQ, faq, , c++, a, b, c")).toEqual([
      "customer-support",
      "faq",
      "c",
      "a",
      "b",
    ]);
  });

  it("needs a name, a description and one of the gallery's categories", () => {
    const good = { name: "Helper", description: "Answers things.", category: "writing", icon: "pen", tags: [], visibility: "public" };
    expect(listingSchema.safeParse(good).success).toBe(true);
    expect(listingSchema.safeParse({ ...good, description: " " }).success).toBe(false);
    expect(listingSchema.safeParse({ ...good, category: "" }).success).toBe(false);
    // Unpublishing is its own action; it can't be slipped in through the details.
    expect(listingSchema.safeParse({ ...good, visibility: "private" }).success).toBe(false);
  });
});
