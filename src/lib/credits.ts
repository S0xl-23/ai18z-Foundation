import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { MAX_AGENTS, MAX_AGENT_INSTRUCTIONS, MAX_AGENT_KNOWLEDGE } from "./chat-shared";
import { fromRawTokens } from "./credits-shared";
import { SHARED_PER_AGENT } from "./shared-agent-shared";

export type Tier = {
  tier: string;
  rank: number;
  label: string;
  priceCredits: number;
  dailyMessages: number;
  maxInstructions: number;
  maxKnowledge: number;
  /** Suggested questions, reply language and staying on one subject. */
  advanced: boolean;
  /** The agent thinks longer before it answers. */
  deepThinking: boolean;
};

/** What every agent starts with, and what applies if the tiers can't be read. */
export const BASIC_TIER: Tier = {
  tier: "basic",
  rank: 0,
  label: "Basic",
  priceCredits: 0,
  dailyMessages: SHARED_PER_AGENT,
  maxInstructions: MAX_AGENT_INSTRUCTIONS,
  maxKnowledge: MAX_AGENT_KNOWLEDGE,
  advanced: false,
  deepThinking: false,
};

/** What a tier adds beyond its sizes, in words. */
export const tierExtras = (tier: Tier): string =>
  [tier.advanced ? "Advanced settings" : "", tier.deepThinking ? "Deeper thinking" : ""]
    .filter(Boolean)
    .join(", ");

export const tierOf = (tiers: readonly Tier[], name: string): Tier =>
  tiers.find((tier) => tier.tier === name) ?? BASIC_TIER;

/** Credits needed to move an agent up, or null when the tier isn't higher. */
export const upgradeCost = (from: Tier, to: Tier): number | null =>
  to.rank > from.rank ? to.priceCredits - from.priceCredits : null;

export const tiersQuery = queryOptions({
  queryKey: ["tiers"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<Tier[]> => {
    const { data, error } = await supabase.from("agent_tiers").select("*").order("rank");
    if (error) throw new Error(error.message);
    return data.map((row) => ({
      tier: row.tier,
      rank: row.rank,
      label: row.label,
      priceCredits: row.price_credits,
      dailyMessages: row.daily_messages,
      maxInstructions: row.max_instructions,
      maxKnowledge: row.max_knowledge,
      advanced: row.advanced,
      deepThinking: row.deep_thinking,
    }));
  },
});

export type Credits = {
  balance: number;
  earned: number;
  agentLimit: number;
  slotPackCredits: number;
  slotPackAgents: number;
};

export async function fetchCredits(): Promise<Credits> {
  const { data, error } = await supabase.rpc("credit_summary");
  if (error) throw new Error(error.message);
  const row = data[0];
  return {
    balance: (row?.earned ?? 0) - (row?.spent ?? 0),
    earned: row?.earned ?? 0,
    agentLimit: row?.agent_limit ?? MAX_AGENTS,
    slotPackCredits: row?.slot_pack_credits ?? 0,
    slotPackAgents: row?.slot_pack_agents ?? 0,
  };
}

export const creditsQuery = queryOptions({ queryKey: ["credits"], queryFn: fetchCredits });

/** One credited burn; tokens are whole tokens. */
export type Burn = { signature: string; tokens: number; credits: number; createdAt: string };

export const burnsQuery = queryOptions({
  queryKey: ["credits", "burns"],
  queryFn: async (): Promise<Burn[]> => {
    const { data, error } = await supabase
      .from("token_burns")
      .select("signature, tokens, credits, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data.map((row) => ({
      signature: row.signature,
      tokens: fromRawTokens(Math.round(row.tokens)),
      credits: row.credits,
      createdAt: row.created_at,
    }));
  },
});

export class NotEnoughCreditsError extends Error {}

const settle = (outcome: string | null) => {
  if (outcome === "credits") throw new NotEnoughCreditsError("Not enough credits");
  if (outcome !== "ok") throw new Error(outcome ?? "No answer");
};

export async function upgradeAgentTier(agentId: string, tier: string): Promise<void> {
  const { data, error } = await supabase.rpc("upgrade_agent_tier", { _agent: agentId, _tier: tier });
  if (error) throw new Error(error.message);
  settle(data);
}

export async function buyAgentSlots(): Promise<void> {
  const { data, error } = await supabase.rpc("buy_agent_slots");
  if (error) throw new Error(error.message);
  settle(data);
}

// ── Burns everyone can see ──────────────────────────────────────────────────
/** How often the public burn figures are read again. */
export const BURN_FEED_REFRESH_MS = 10_000;

export type BurnTotals = { tokens: number; burns: number; credits: number };
export type PublicBurn = Burn & { wallet: string };

export const burnTotalsQuery = queryOptions({
  queryKey: ["burn-feed", "totals"],
  queryFn: async (): Promise<BurnTotals> => {
    const { data, error } = await supabase.rpc("burn_totals");
    if (error) throw new Error(error.message);
    const row = data[0];
    return { tokens: row?.tokens ?? 0, burns: row?.burns ?? 0, credits: row?.credits ?? 0 };
  },
});

/** The newest burns on ai18z, or only one wallet's when a wallet is given. */
export const recentBurnsQuery = (wallet: string | null) =>
  queryOptions({
    queryKey: ["burn-feed", "recent", wallet],
    queryFn: async (): Promise<PublicBurn[]> => {
      const { data, error } = await supabase.rpc("recent_burns", wallet ? { _wallet: wallet } : {});
      if (error) throw new Error(error.message);
      return data.map((row) => ({
        signature: row.signature,
        wallet: row.wallet,
        tokens: row.tokens,
        credits: row.credits,
        createdAt: row.created_at,
      }));
    },
  });
