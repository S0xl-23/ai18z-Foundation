import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildSharedInstructions, reasoningEffort } from "./chat-shared";
import {
  MAX_SHARED_MESSAGE,
  SHARED_LIMIT_MESSAGES,
  SHARED_PER_AGENT,
  SHARED_PER_VISITOR,
  cleanSharedMessages,
  isShareId,
  type SharedMessage,
} from "./shared-agent-shared";

export const plain = (message: string, status: number) =>
  new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });

// Visitors have no account, so the agent is found by its share code alone. Only agents whose
// owner turned sharing on have one, and only these columns ever leave the database.
async function findSharedAgent(shareId: string) {
  const { data, error } = await supabaseAdmin
    .from("agents")
    .select("id, name, tone, response_length, instructions, knowledge, greeting, starters, reply_language, focus, off_topic_reply, deep_thinking, agent_tiers(daily_messages)")
    .eq("share_id", shareId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** The public face of a shared agent: its name, opening message and suggested questions, nothing else. */
export async function sharedAgentFace(
  shareId: string,
): Promise<{ name: string; greeting: string; starters: string[] } | null> {
  if (!isShareId(shareId)) return null;
  const agent = await findSharedAgent(shareId);
  return agent ? { name: agent.name, greeting: agent.greeting, starters: agent.starters } : null;
}

export async function visitorKey(request: Request): Promise<string> {
  const headers = request.headers;
  const ip =
    headers.get("cf-connecting-ip") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ai18z-share:${ip}`));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** One reply from a shared agent to a visitor. Nothing the visitor writes is stored. */
export async function handleSharedAgentRequest(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const shareId = fields["shareId"];
  const messages = cleanSharedMessages(fields["messages"]);
  if (!isShareId(shareId)) return plain("This agent isn't available.", 404);
  if (!messages) return plain(`Write a message of up to ${MAX_SHARED_MESSAGE} characters.`, 400);

  let agent: Awaited<ReturnType<typeof findSharedAgent>>;
  try {
    agent = await findSharedAgent(shareId);
  } catch (error) {
    console.error("[shared agent] lookup failed", error);
    return plain("This agent is unavailable right now. Try again in a moment.", 503);
  }
  if (!agent) return plain("This agent isn't available. Its owner may have stopped sharing it.", 404);

  // Daily limits are checked and counted before any AI usage; if they can't be, nothing runs.
  const claim = await supabaseAdmin.rpc("claim_shared_agent_message", {
    _agent: agent.id,
    _visitor: await visitorKey(request),
    _per_visitor: SHARED_PER_VISITOR,
    // The agent's tier, bought with credits, decides how much it answers in a day.
    _per_agent: agent.agent_tiers?.daily_messages ?? SHARED_PER_AGENT,
  });
  if (claim.error) {
    console.error("[shared agent] limit check failed", claim.error);
    return plain("This agent is unavailable right now. Try again in a moment.", 503);
  }
  if (claim.data === "visitor" || claim.data === "agent") {
    return plain(SHARED_LIMIT_MESSAGES[claim.data], 429);
  }

  return streamAgentReply({
    label: "shared agent",
    instructions: buildSharedInstructions({
      name: agent.name,
      tone: agent.tone,
      responseLength: agent.response_length,
      instructions: agent.instructions,
      knowledge: agent.knowledge,
      replyLanguage: agent.reply_language,
      focus: agent.focus,
      offTopicReply: agent.off_topic_reply,
    }),
    messages,
    deepThinking: agent.deep_thinking,
  });
}

/** Streams one reply as plain text. Callers check their daily limit before calling this. */
export async function streamAgentReply(reply: {
  label: string;
  instructions: string;
  messages: readonly SharedMessage[];
  deepThinking: boolean;
}): Promise<Response> {
  let events: Awaited<ReturnType<typeof streamResponse>>;
  try {
    events = await streamResponse({
      model: "openai/gpt-6.1-sol",
      instructions: reply.instructions,
      input: reply.messages.map((message) => ({ role: message.role, content: message.text })),
      reasoning: { effort: reasoningEffort(reply.deepThinking) },
    });
  } catch (error) {
    console.error(`[${reply.label}] reply failed`, error);
    if (error instanceof PaymentRequiredError || error instanceof RateLimitError) {
      return plain("This agent is busy right now. Try again in a moment.", 503);
    }
    if (error instanceof GatewayError) return plain("The agent couldn't answer this time. Try again.", 502);
    return plain("Something went wrong. Try again.", 500);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events) {
          if (
            event.type === "response.output_text.delta" ||
            event.type === "response.refusal.delta"
          ) {
            controller.enqueue(encoder.encode(event.delta));
          }
        }
        controller.close();
      } catch (error) {
        console.error(`[${reply.label}] reply failed midway`, error);
        controller.error(error);
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Counts a visitor opening a shared agent, once per agent per day. Never tells the caller anything. */
export async function handleSharedAgentVisit(request: Request): Promise<Response> {
  const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  const body: unknown = await request.json().catch(() => null);
  const shareId = body && typeof body === "object" ? (body as Record<string, unknown>)["shareId"] : null;
  if (!isShareId(shareId)) return done;
  try {
    const agent = await findSharedAgent(shareId);
    if (!agent) return done;
    const { error } = await supabaseAdmin.rpc("record_shared_agent_visit", {
      _agent: agent.id,
      _visitor: await visitorKey(request),
    });
    if (error) console.error("[shared agent] visit not counted", error);
  } catch (error) {
    console.error("[shared agent] visit not counted", error);
  }
  return done;
}
