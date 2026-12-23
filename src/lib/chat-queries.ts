import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { UIMessage } from "ai";

import { supabase } from "@/integrations/supabase/client";
import { MIN_SEARCH_LENGTH, textFromParts } from "./chat-shared";

export type ChatThread = {
  id: string;
  title: string;
  updatedAt: string;
  agentId: string | null;
};

export const threadsQuery = queryOptions({
  queryKey: ["chat", "threads"],
  queryFn: async (): Promise<ChatThread[]> => {
    const { data, error } = await supabase
      .from("chat_threads")
      .select("id, title, updated_at, agent_id")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data.map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
      agentId: row.agent_id,
    }));
  },
});

export const threadQuery = (threadId: string) =>
  queryOptions({
    queryKey: ["chat", "thread", threadId],
    staleTime: 0,
    queryFn: async (): Promise<{
      title: string;
      agentId: string | null;
      messages: UIMessage[];
    }> => {
      const thread = await supabase
        .from("chat_threads")
        .select("id, title, agent_id")
        .eq("id", threadId)
        .maybeSingle();
      if (thread.error) throw new Error(thread.error.message);
      if (!thread.data) throw notFound();

      const rows = await supabase
        .from("chat_messages")
        .select("id, role, parts")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true })
        .limit(500);
      if (rows.error) throw new Error(rows.error.message);

      return {
        title: thread.data.title,
        agentId: thread.data.agent_id,
        messages: rows.data.map((row) => ({
          id: row.id,
          role: row.role === "assistant" ? "assistant" : "user",
          parts: [{ type: "text", text: textFromParts(row.parts) }],
        })),
      };
    },
  });

/** Ids of the caller's conversations whose title or messages contain the text. */
export const searchThreadsQuery = (text: string) =>
  queryOptions({
    queryKey: ["chat", "search", text],
    enabled: text.length >= MIN_SEARCH_LENGTH,
    staleTime: 30 * 1000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.rpc("search_chat_threads", { q: text });
      if (error) throw new Error(error.message);
      return data;
    },
  });

export async function createThread(agentId?: string | null): Promise<string> {
  const { data, error } = await supabase
    .from("chat_threads")
    .insert(agentId ? { agent_id: agentId } : {})
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function deleteThread(threadId: string): Promise<void> {
  const { error } = await supabase.from("chat_threads").delete().eq("id", threadId);
  if (error) throw new Error(error.message);
}
