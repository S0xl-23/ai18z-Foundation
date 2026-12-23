import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import {
  AGENT_FETCH_CAP,
  MAX_AGENT_GREETING,
  MAX_AGENT_INSTRUCTIONS,
  MAX_AGENT_KNOWLEDGE,
  MAX_AGENT_FOCUS,
  MAX_AGENT_NAME,
  MAX_OFF_TOPIC_REPLY,
  MAX_REPLY_LANGUAGE,
  MAX_STARTERS,
  MAX_STARTER_LENGTH,
  RESPONSE_LENGTHS,
  TONES,
  asResponseLength,
  asTone,
  cleanStarters,
  type ResponseLength,
  type Tone,
} from "./chat-shared";
import { fetchCredits } from "./credits";

export type Agent = {
  id: string;
  name: string;
  tone: Tone;
  responseLength: ResponseLength;
  instructions: string;
  /** Facts and notes the agent can answer from. */
  knowledge: string;
  /** What the agent says first to visitors of its public page. */
  greeting: string;
  /** Advanced: questions visitors can tap to start. */
  starters: string[];
  /** Advanced: the language every reply is written in. */
  replyLanguage: string;
  /** Advanced: the only subject the agent helps with. */
  focus: string;
  /** Advanced: what the agent says when a message is outside its subject. */
  offTopicReply: string;
  /** Highest tier: the agent thinks longer before it answers. */
  deepThinking: boolean;
  /** The code in this agent's public link, or null while it is private. */
  shareId: string | null;
  /** The agent's tier, bought with credits; it decides its limits. */
  tier: string;
};

export type AgentInput = Omit<Agent, "id" | "shareId" | "tier">;

export type AgentSizes = {
  maxInstructions: number;
  maxKnowledge: number;
  /** Whether the agent's tier includes the advanced settings. */
  advanced?: boolean;
  /** Whether the agent's tier includes deeper thinking. */
  deepThinking?: boolean;
};
const BASIC_SIZES: AgentSizes = {
  maxInstructions: MAX_AGENT_INSTRUCTIONS,
  maxKnowledge: MAX_AGENT_KNOWLEDGE,
};

/** The rules an agent's details must meet; a higher tier allows longer instructions and knowledge. */
export const agentSchemaFor = (sizes: AgentSizes) => z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give your agent a name.")
    .max(MAX_AGENT_NAME, `Keep the name under ${MAX_AGENT_NAME} characters.`),
  tone: z.enum(TONES.map((tone) => tone.value)),
  responseLength: z.enum(RESPONSE_LENGTHS.map((length) => length.value)),
  instructions: z
    .string()
    .trim()
    .max(
      sizes.maxInstructions,
      `Keep the instructions under ${sizes.maxInstructions.toLocaleString("en")} characters.`,
    ),
  knowledge: z
    .string()
    .trim()
    .max(
      sizes.maxKnowledge,
      `Keep the knowledge under ${sizes.maxKnowledge.toLocaleString("en")} characters.`,
    ),
  greeting: z
    .string()
    .trim()
    .max(MAX_AGENT_GREETING, `Keep the opening message under ${MAX_AGENT_GREETING} characters.`),
  starters: z
    .array(
      z
        .string()
        .trim()
        .max(MAX_STARTER_LENGTH, `Keep each suggested question under ${MAX_STARTER_LENGTH} characters.`),
    )
    .transform(cleanStarters)
    .pipe(z.array(z.string()).max(MAX_STARTERS)),
  replyLanguage: z
    .string()
    .trim()
    .max(MAX_REPLY_LANGUAGE, `Keep the language under ${MAX_REPLY_LANGUAGE} characters.`),
  focus: z.string().trim().max(MAX_AGENT_FOCUS, `Keep the subject under ${MAX_AGENT_FOCUS} characters.`),
  offTopicReply: z
    .string()
    .trim()
    .max(MAX_OFF_TOPIC_REPLY, `Keep the off-topic reply under ${MAX_OFF_TOPIC_REPLY} characters.`),
  deepThinking: z.boolean(),
});

/** The advanced settings as they are saved, for a tier that includes them. */
export function advancedValues(
  values: Pick<AgentInput, "starters" | "replyLanguage" | "focus" | "offTopicReply" | "deepThinking">,
  sizes: AgentSizes,
) {
  return {
    // Settings a tier doesn't include are left as they are, never written.
    ...(sizes.advanced
      ? {
          starters: values.starters,
          reply_language: values.replyLanguage,
          focus: values.focus,
          off_topic_reply: values.offTopicReply,
        }
      : {}),
    ...(sizes.deepThinking ? { deep_thinking: values.deepThinking } : {}),
  };
}

export const agentInputSchema = agentSchemaFor(BASIC_SIZES);

/** A new agent's settings before anything is filled in. */
export const BLANK_AGENT: AgentInput = {
  name: "",
  tone: "friendly",
  responseLength: "balanced",
  instructions: "",
  knowledge: "",
  greeting: "",
  starters: [],
  replyLanguage: "",
  focus: "",
  offTopicReply: "",
  deepThinking: false,
};

/** The editable part of a saved agent. */
export const toAgentInput = (agent: Agent): AgentInput => ({
  name: agent.name,
  tone: agent.tone,
  responseLength: agent.responseLength,
  instructions: agent.instructions,
  knowledge: agent.knowledge,
  greeting: agent.greeting,
  starters: agent.starters,
  replyLanguage: agent.replyLanguage,
  focus: agent.focus,
  offTopicReply: agent.offTopicReply,
  deepThinking: agent.deepThinking,
});

export class AgentLimitError extends Error {}

const COLUMNS =
  "id, name, tone, response_length, instructions, knowledge, greeting, starters, reply_language, focus, off_topic_reply, deep_thinking, share_id, tier";

type AgentRow = {
  id: string;
  name: string;
  tone: string;
  response_length: string;
  instructions: string;
  knowledge: string;
  greeting: string;
  starters: string[];
  reply_language: string;
  focus: string;
  off_topic_reply: string;
  deep_thinking: boolean;
  share_id: string | null;
  tier: string;
};

const toAgent = (row: AgentRow): Agent => ({
  id: row.id,
  name: row.name,
  tone: asTone(row.tone),
  responseLength: asResponseLength(row.response_length),
  instructions: row.instructions,
  knowledge: row.knowledge,
  greeting: row.greeting,
  starters: row.starters,
  replyLanguage: row.reply_language,
  focus: row.focus,
  offTopicReply: row.off_topic_reply,
  deepThinking: row.deep_thinking,
  shareId: row.share_id,
  tier: row.tier,
});

/** A message people can read, whether the input or the save failed. */
export function agentErrorMessage(error: unknown): string {
  if (error instanceof AgentLimitError) return error.message;
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? "Check the agent details.";
  return "The agent couldn't be saved. Try again.";
}

export const agentsQuery = queryOptions({
  queryKey: ["agents"],
  queryFn: async (): Promise<Agent[]> => {
    const { data, error } = await supabase
      .from("agents")
      .select(COLUMNS)
      .order("created_at", { ascending: true })
      .limit(AGENT_FETCH_CAP);
    if (error) throw new Error(error.message);
    return data.map(toAgent);
  },
});

export async function createAgent(input: AgentInput): Promise<Agent> {
  const values = agentInputSchema.parse(input);
  const [existing, credits] = await Promise.all([
    supabase.from("agents").select("id", { count: "exact", head: true }),
    fetchCredits(),
  ]);
  if ((existing.count ?? 0) >= credits.agentLimit) {
    throw new AgentLimitError(
      `You have ${credits.agentLimit} agents, the most this account can keep. Delete one, or add room with credits.`,
    );
  }
  const { data, error } = await supabase
    .from("agents")
    .insert({
      name: values.name,
      tone: values.tone,
      response_length: values.responseLength,
      instructions: values.instructions,
      knowledge: values.knowledge,
      greeting: values.greeting,
    })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return toAgent(data);
}

export async function updateAgent(
  id: string,
  input: AgentInput,
  sizes: AgentSizes = BASIC_SIZES,
): Promise<Agent> {
  const values = agentSchemaFor(sizes).parse(input);
  const { data, error } = await supabase
    .from("agents")
    .update({
      name: values.name,
      tone: values.tone,
      response_length: values.responseLength,
      instructions: values.instructions,
      knowledge: values.knowledge,
      greeting: values.greeting,
      ...advancedValues(values, sizes),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return toAgent(data);
}

export async function deleteAgent(id: string): Promise<void> {
  const { error } = await supabase.from("agents").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Turns an agent's public link on (with a fresh, unguessable code) or off. */
export async function setAgentSharing(id: string, shared: boolean): Promise<Agent> {
  const { data, error } = await supabase
    .from("agents")
    .update({ share_id: shared ? crypto.randomUUID().replaceAll("-", "") : null })
    .eq("id", id)
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return toAgent(data);
}
