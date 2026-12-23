// Rules for an agent's public link, shared by the page, the server and tests.
export const AGENT_SITE_ORIGIN = "https://ai18z.com";
export const AGENT_BUILDER_URL = `${AGENT_SITE_ORIGIN}/builder`;
export const publicAgentUrl = (shareId: string) => `${AGENT_SITE_ORIGIN}/a/${shareId}`;
export const MAX_SHARED_MESSAGE = 1000;
/** How much of the conversation so far is sent along with a new message. */
export const SHARED_HISTORY = 12;
/** Messages one visitor may send one shared agent per day. */
export const SHARED_PER_VISITOR = 20;
/** Messages all visitors together may send one shared agent per day. */
export const SHARED_PER_AGENT = 100;

export type SharedMessage = { role: "user" | "assistant"; text: string };

export const isShareId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9]{24,40}$/.test(value);

/**
 * What a visitor's browser sent, made safe to answer: the newest messages only, each of
 * limited length, ending with the visitor's own message. Anything else is refused.
 */
export function cleanSharedMessages(value: unknown): SharedMessage[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const messages: SharedMessage[] = [];
  for (const item of value.slice(-SHARED_HISTORY)) {
    if (!item || typeof item !== "object") return null;
    const { role, text } = item as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof text !== "string") return null;
    const clean = text.trim();
    if (!clean) continue;
    // Earlier answers may be long; they are shortened rather than refused.
    messages.push({ role, text: role === "user" ? clean : clean.slice(0, 4000) });
  }
  const last = messages.at(-1);
  if (!last || last.role !== "user") return null;
  if (messages.some((m) => m.role === "user" && m.text.length > MAX_SHARED_MESSAGE)) return null;
  return messages;
}

export const SHARED_LIMIT_MESSAGES = {
  visitor: `You've reached today's ${SHARED_PER_VISITOR} messages with this agent. Come back tomorrow, or build your own on ai18z.`,
  agent: "This agent has answered all it can for today. Come back tomorrow, or build your own on ai18z.",
} as const;

const escapeAttribute = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The code an owner pastes into their own site to show the agent's chat box there. */
export function embedSnippet(shareId: string, name: string): string {
  const title = escapeAttribute(`Chat with ${name}`);
  return `<iframe src="${AGENT_SITE_ORIGIN}/embed/${shareId}" title="${title}" width="400" height="600" style="border:1px solid #d4d4d4;border-radius:12px;max-width:100%" loading="lazy"></iframe>`;
}
