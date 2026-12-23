import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";
import { createClient } from "@supabase/supabase-js";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_THREAD_TITLE,
  MAX_MESSAGE_LENGTH,
  AGENT_FETCH_CAP,
  MEMORY_MESSAGES,
  buildInstructions,
  reasoningEffort,
  resolveAgent,
  textFromParts,
  titleFromMessage,
} from "./chat-shared";

const HISTORY_LIMIT = 30;

const bodySchema = z.object({
  threadId: z.uuid(),
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

const plain = (message: string, status: number) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

/** A client that acts as the signed-in caller, so row-level rules apply to every query. */
export async function callerClient(request: Request) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Backend connection is not configured.");

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (token.split(".").length !== 3) return null;

  const supabase = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims.sub) return null;
  return { supabase, userId: data.claims.sub };
}

function errorMessage(error: unknown): string {
  if (error instanceof PaymentRequiredError) {
    return "The assistant is out of AI credits. Add credits to this workspace, then try again.";
  }
  if (error instanceof RateLimitError) {
    return "The assistant is busy right now. Wait a moment, then send your message again.";
  }
  if (error instanceof GatewayError) {
    return "The assistant couldn't answer this time. Your message is saved; try sending it again.";
  }
  if (error instanceof Error && error.message.startsWith("chat:")) return error.message.slice(5);
  return "Something went wrong while answering. Try again.";
}

export async function handleChatRequest(request: Request): Promise<Response> {
  const caller = await callerClient(request);
  if (!caller) return plain("Sign in to use the chat.", 401);
  const { supabase, userId } = caller;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return plain(`Write a message of up to ${MAX_MESSAGE_LENGTH} characters.`, 400);
  }
  const { threadId, text } = parsed.data;

  // Row-level rules only return the thread to its owner.
  const thread = await supabase
    .from("chat_threads")
    .select("id, title, agent_id")
    .eq("id", threadId)
    .maybeSingle();
  if (thread.error) return plain("The conversation couldn't be loaded. Try again.", 500);
  if (!thread.data) return plain("This conversation doesn't exist.", 404);
  const currentTitle = thread.data.title;

  // The agent's settings and the person's name shape every reply; both are owner-only rows.
  const [agents, profile] = await Promise.all([
    supabase
      .from("agents")
      .select(
        "id, name, tone, response_length, instructions, knowledge, reply_language, focus, off_topic_reply, deep_thinking",
      )
      .order("created_at", { ascending: true })
      .limit(AGENT_FETCH_CAP),
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
  ]);
  if (agents.error) console.error("[chat] loading agents failed", agents.error);
  if (profile.error) console.error("[chat] loading profile failed", profile.error);
  // A conversation without an agent of its own is answered by the account's first agent.
  const agent = resolveAgent(thread.data.agent_id, agents.data ?? []);

  // The agent is reminded of what was said in its other conversations.
  const earlier = agent
    ? await supabase
        .from("chat_messages")
        .select("role, parts, chat_threads!inner(title, agent_id)")
        .eq("chat_threads.agent_id", agent.id)
        .neq("thread_id", threadId)
        .order("created_at", { ascending: false })
        .limit(MEMORY_MESSAGES)
    : null;
  if (earlier?.error) console.error("[chat] loading memory failed", earlier.error);
  const memory = (earlier?.data ?? []).reverse().map((row) => ({
    conversation: row.chat_threads.title,
    role: row.role,
    text: textFromParts(row.parts),
  }));

  const instructions = buildInstructions(
    agent
      ? {
          name: agent.name,
          tone: agent.tone,
          responseLength: agent.response_length,
          instructions: agent.instructions,
          knowledge: agent.knowledge,
          replyLanguage: agent.reply_language,
          focus: agent.focus,
          offTopicReply: agent.off_topic_reply,
        }
      : null,
    profile.data?.display_name ?? "",
    memory,
  );

  const history = await supabase
    .from("chat_messages")
    .select("role, parts")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);
  if (history.error) return plain("The conversation couldn't be loaded. Try again.", 500);

  const userInsert = await supabase.from("chat_messages").insert({
    thread_id: threadId,
    user_id: userId,
    role: "user",
    parts: [{ type: "text", text }],
  });
  if (userInsert.error) {
    console.error("[chat] saving user message failed", userInsert.error);
    return plain("Your message couldn't be saved. Try again.", 500);
  }

  const touch = await supabase
    .from("chat_threads")
    .update({
      updated_at: new Date().toISOString(),
      ...(currentTitle === DEFAULT_THREAD_TITLE ? { title: titleFromMessage(text) } : {}),
      ...(agent && agent.id !== thread.data.agent_id ? { agent_id: agent.id } : {}),
    })
    .eq("id", threadId);
  if (touch.error) console.error("[chat] updating thread failed", touch.error);

  const input = [
    ...history.data
      .reverse()
      .map((row) => ({
        role: row.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: textFromParts(row.parts),
      }))
      .filter((item) => item.content.length > 0),
    { role: "user" as const, content: text },
  ];

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const partId = "reply";
      let reply = "";
      let saved = false;
      const saveReply = async () => {
        if (saved || !reply.trim()) return;
        saved = true;
        const { error } = await supabase.from("chat_messages").insert({
          thread_id: threadId,
          user_id: userId,
          role: "assistant",
          parts: [{ type: "text", text: reply }],
        });
        if (error) {
          console.error("[chat] saving reply failed", error);
          throw new Error("chat:The answer couldn't be saved to this conversation.");
        }
      };

      try {
        const events = await streamResponse({
          model: "openai/gpt-6.1-sol",
          instructions,
          input,
          reasoning: { effort: reasoningEffort(agent?.deep_thinking ?? false) },
        });
        writer.write({ type: "start" });
        writer.write({ type: "text-start", id: partId });
        for await (const event of events) {
          if (
            event.type === "response.output_text.delta" ||
            event.type === "response.refusal.delta"
          ) {
            reply += event.delta;
            writer.write({ type: "text-delta", id: partId, delta: event.delta });
          }
        }
        writer.write({ type: "text-end", id: partId });
        if (!reply.trim())
          throw new Error("chat:The assistant didn't return an answer. Try again.");
        await saveReply();
        writer.write({ type: "finish" });
      } finally {
        // Keeps whatever was written if the person pressed Stop or the answer failed midway.
        await saveReply().catch(() => undefined);
      }
    },
    onError: (error) => {
      console.error("[chat] reply failed", error);
      return errorMessage(error);
    },
  });

  return createUIMessageStreamResponse({ stream });
}
