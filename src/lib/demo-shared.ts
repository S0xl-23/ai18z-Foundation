// Rules for the homepage demo, shared by the page, the server and tests.
export const MAX_DEMO_QUESTION = 300;
/** Questions one visitor may ask per day. */
export const DEMO_PER_VISITOR = 5;
/** Questions all visitors together may ask per day, so the demo can't run up AI usage. */
export const DEMO_PER_DAY = 200;

/** A demo question is one tidy line; anything empty or too long is refused. */
export function cleanDemoQuestion(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean || clean.length > MAX_DEMO_QUESTION) return null;
  return clean;
}

export const DEMO_LIMIT_MESSAGES = {
  visitor: `You've used today's ${DEMO_PER_VISITOR} demo questions. Create a free account to keep talking.`,
  site: "The demo has reached its limit for today. Create a free account to keep talking.",
} as const;
