import { describe, expect, it } from "vitest";

import { agentSchemaFor, BLANK_AGENT } from "@/lib/agents";
import { BASIC_TIER, upgradeCost, type Tier } from "@/lib/credits";
import { TOKEN_MINT, burnMemo, creditsForBurn, readBurn, toRawTokens } from "@/lib/credits-shared";

const memo = burnMemo("user-1");
const burnOf = (amount: string, mint = TOKEN_MINT) => ({
  program: "spl-token",
  parsed: {
    type: "burnChecked",
    info: { account: "acc", authority: "wallet-1", mint, tokenAmount: { amount, decimals: 6 } },
  },
});
const tx = (instructions: unknown[], err: unknown = null) => ({
  meta: { err },
  transaction: { message: { instructions } },
});
const note = (text: string) => ({ program: "spl-memo", parsed: text });

describe("burn rate", () => {
  it("gives 50 credits for 3,500,000 tokens", () => {
    expect(creditsForBurn(toRawTokens(3_500_000))).toBe(50);
    expect(creditsForBurn(toRawTokens(7_000_000))).toBe(100);
  });
  it("rounds smaller burns down to whole credits", () => {
    expect(creditsForBurn(toRawTokens(70_000))).toBe(1);
    expect(creditsForBurn(toRawTokens(69_999))).toBe(0);
  });
});

describe("reading a burn", () => {
  const amount = toRawTokens(3_500_000).toString();
  it("accepts a successful burn of the token carrying the account's note", () => {
    expect(readBurn(tx([burnOf(amount), note(memo)]), memo)).toEqual({
      ok: true,
      tokens: toRawTokens(3_500_000),
      wallet: "wallet-1",
    });
  });
  it("refuses a burn of another token", () => {
    expect(readBurn(tx([burnOf(amount, "OtherMint"), note(memo)]), memo)).toEqual({ ok: false, reason: "no_burn" });
  });
  it("refuses a burn made for another account", () => {
    expect(readBurn(tx([burnOf(amount), note(burnMemo("user-2"))]), memo)).toEqual({ ok: false, reason: "other_account" });
    expect(readBurn(tx([burnOf(amount)]), memo)).toEqual({ ok: false, reason: "other_account" });
  });
  it("refuses a failed transaction and a plain transfer", () => {
    expect(readBurn(tx([burnOf(amount), note(memo)], { InstructionError: [0, "x"] }), memo)).toEqual({ ok: false, reason: "failed" });
    const transfer = { program: "spl-token", parsed: { type: "transferChecked", info: { mint: TOKEN_MINT, tokenAmount: { amount } } } };
    expect(readBurn(tx([transfer, note(memo)]), memo)).toEqual({ ok: false, reason: "no_burn" });
  });
});

describe("tiers", () => {
  const pro: Tier = { ...BASIC_TIER, tier: "pro", rank: 1, priceCredits: 50, maxInstructions: 6000 };
  const max: Tier = { ...BASIC_TIER, tier: "max", rank: 2, priceCredits: 150 };
  it("charges only the difference when moving up, and never sells a lower tier", () => {
    expect(upgradeCost(BASIC_TIER, pro)).toBe(50);
    expect(upgradeCost(pro, max)).toBe(100);
    expect(upgradeCost(max, pro)).toBeNull();
    expect(upgradeCost(pro, pro)).toBeNull();
  });
  it("lets a higher tier hold longer instructions", () => {
    const agent = { ...BLANK_AGENT, name: "Nova", instructions: "a".repeat(2001) };
    expect(agentSchemaFor(BASIC_TIER).safeParse(agent).success).toBe(false);
    expect(agentSchemaFor(pro).safeParse(agent).success).toBe(true);
  });
});
