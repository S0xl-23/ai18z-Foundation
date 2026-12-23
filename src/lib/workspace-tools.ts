import type { UIMessage } from "ai";

export const WORKSPACE_ACTIONS = [
  {
    id: "summary",
    label: "Summarize",
    prompt:
      "Summarize our conversation so far. Separate key points, decisions, and unresolved questions. Use only information already in this conversation; do not invent facts.",
  },
  {
    id: "actions",
    label: "Action list",
    prompt:
      "Turn our conversation so far into an actionable checklist. Include priorities, dependencies, and suggested next steps. Mark missing information clearly; do not invent deadlines or owners.",
  },
] as const;

export const PROMPT_KITS = [
  {
    label: "Build a plan",
    text: "Help me build a practical plan.\n\nGoal: \nConstraints: \nDeadline: \n\nBreak it into steps, explain trade-offs, and flag what you need to know.",
  },
  {
    label: "Review code",
    text: "Review the code below for correctness, security, and readability. Prioritize issues and propose concrete fixes. Do not claim to have run the code.\n\nCode:\n",
  },
  {
    label: "Compare options",
    text: "Help me compare these options.\n\nOptions: \nMy priorities: \nBudget or constraints: \n\nShow the trade-offs in a table and explain your recommendation.",
  },
  {
    label: "Write a brief",
    text: "Help me write a clear brief.\n\nAudience: \nObjective: \nKey details: \nTone: \n\nAsk about missing details rather than inventing them.",
  },
] as const;

export function messageText(message: UIMessage): string {
  return message.parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
}

export function matchingMessages(messages: UIMessage[], query: string): string[] {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return [];
  return messages
    .filter((message) => messageText(message).toLocaleLowerCase().includes(term))
    .map((message) => message.id);
}

export function canRunConversationTool(messages: UIMessage[], busy: boolean): boolean {
  return (
    !busy &&
    messages.some(
      (message) => message.role === "assistant" && messageText(message).trim().length > 0,
    )
  );
}
