// Rules for the Community gallery, shared by the pages, the server and tests.
import { z } from "zod";

import { AGENT_SITE_ORIGIN } from "./shared-agent-shared";

export const CATEGORIES = [
  { value: "research", label: "Research" },
  { value: "software", label: "Software Development" },
  { value: "productivity", label: "Productivity" },
  { value: "writing", label: "Writing" },
  { value: "education", label: "Education" },
  { value: "business", label: "Business" },
  { value: "data", label: "Data Analysis" },
  { value: "assistant", label: "Personal Assistant" },
  { value: "other", label: "Other" },
] as const;
export type Category = (typeof CATEGORIES)[number]["value"];
const CATEGORY_VALUES = CATEGORIES.map((item) => item.value);
export const asCategory = (value: string): Category | "" =>
  CATEGORY_VALUES.find((item) => item === value) ?? "";
export const categoryLabel = (value: string): string =>
  CATEGORIES.find((item) => item.value === value)?.label ?? "Other";

/** The pictures a creator can pick for a published agent. */
export const ICONS = [
  "star", "bot", "book", "code", "pen", "chart", "briefcase", "school", "search", "chat", "calendar", "globe",
] as const;
export type IconKey = (typeof ICONS)[number];
export const asIcon = (value: string): IconKey => ICONS.find((item) => item === value) ?? "star";

export const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "forked", label: "Most forked" },
  { value: "published", label: "Recently published" },
  { value: "updated", label: "Recently updated" },
] as const;
export type Sort = (typeof SORTS)[number]["value"] | "trending";
export const asSort = (value: string): (typeof SORTS)[number]["value"] =>
  SORTS.find((item) => item.value === value)?.value ?? "popular";

/** The gallery's three public sections; each is a fixed way of ordering the same agents. */
export const VIEWS = { discover: null, trending: "trending", recent: "published" } as const;
export type View = keyof typeof VIEWS;
export const asView = (value: string): View =>
  value === "trending" || value === "recent" ? value : "discover";

export const VISIBILITIES = [
  { value: "public", label: "Public", hint: "Listed in the gallery" },
  { value: "unlisted", label: "Link only", hint: "Not listed; anyone with the link can open it" },
] as const;
export type Visibility = (typeof VISIBILITIES)[number]["value"] | "private";
export const visibilityLabel = (value: string): string =>
  value === "public" ? "Public" : value === "unlisted" ? "Link only" : "Unpublished";

export const PAGE_SIZE = 12;
export const MAX_LISTING_NAME = 60;
export const MAX_LISTING_DESCRIPTION = 300;
export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 24;
export const MAX_RELEASE_NOTES = 500;
export const MAX_BIO = 280;
/** Preview messages one visitor may send one published agent per day, and all visitors together. */
export const PREVIEW_PER_VISITOR = 5;
export const PREVIEW_PER_AGENT = 50;

export const communityAgentUrl = (id: string) => `${AGENT_SITE_ORIGIN}/community/agent/${id}`;

const RESERVED_USERNAMES = ["ai18z", "admin", "official", "support", "team", "staff"];
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, "Use 3 to 24 letters, numbers or underscores.")
  .refine((value) => !RESERVED_USERNAMES.includes(value), "That username is reserved. Pick another.");
export const bioSchema = z.string().trim().max(MAX_BIO, `Keep the bio under ${MAX_BIO} characters.`);

/** Tags as people type them ("Customer Support, FAQ") turned into short, unique labels. */
export function cleanTags(input: string | readonly string[]): string[] {
  const parts = typeof input === "string" ? input.split(",") : input;
  const tags: string[] = [];
  for (const part of parts) {
    const tag = part
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/^-+|-+$/g, "")
      .slice(0, MAX_TAG_LENGTH);
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags.slice(0, MAX_TAGS);
}

// ── Versions ────────────────────────────────────────────────────────────────
export const FIRST_VERSION = "1.0";
export const isVersion = (value: string): boolean => /^\d{1,4}\.\d{1,4}(\.\d{1,4})?$/.test(value);
const parts = (version: string) => version.split(".").map(Number);

/** Negative when a is older than b, positive when newer; 1.0 is older than 1.0.1. */
export function compareVersions(a: string, b: string): number {
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const l = left[i];
    const r = right[i];
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    if (l !== r) return l - r;
  }
  return 0;
}

/** The version suggested for an update: 1.0 becomes 1.1, 1.4.2 becomes 1.5. */
export function nextVersion(current: string): string {
  if (!isVersion(current)) return FIRST_VERSION;
  const [major = 1, minor = 0] = parts(current);
  return `${major}.${minor + 1}`;
}

const CHANGE_LABELS: Record<string, string> = {
  name: "Name",
  description: "Description",
  category: "Category",
  tone: "Tone",
  response_length: "Response length",
  instructions: "Instructions",
  knowledge: "Knowledge",
  greeting: "Opening message",
  starters: "Suggested questions",
  reply_language: "Reply language",
  focus: "Subject",
  off_topic_reply: "Off-topic reply",
};
/** What changed in a version, in words; unknown parts are left out. */
export const changeLabels = (changes: readonly string[]): string[] =>
  changes.flatMap((key) => {
    const label = CHANGE_LABELS[key];
    return label ? [label] : [];
  });

// ── Publishing ──────────────────────────────────────────────────────────────
export const listingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the agent a public name.")
    .max(MAX_LISTING_NAME, `Keep the name under ${MAX_LISTING_NAME} characters.`),
  description: z
    .string()
    .trim()
    .min(1, "Describe what the agent is for.")
    .max(MAX_LISTING_DESCRIPTION, `Keep the description under ${MAX_LISTING_DESCRIPTION} characters.`),
  category: z.enum(CATEGORY_VALUES, { message: "Choose a category." }),
  icon: z.enum(ICONS),
  tags: z.array(z.string()).transform(cleanTags),
  visibility: z.enum(["public", "unlisted"]),
});
export type ListingInput = z.input<typeof listingSchema>;

export const releaseSchema = z.object({
  version: z.string().trim().refine(isVersion, "Write the version like 1.0 or 1.2.1."),
  notes: z.string().trim().max(MAX_RELEASE_NOTES, `Keep the release notes under ${MAX_RELEASE_NOTES} characters.`),
  shareKnowledge: z.boolean(),
});
export type ReleaseInput = z.input<typeof releaseSchema>;

/** What a published version holds: only the settings its creator shared. */
export const sharedConfigSchema = z.object({
  tone: z.string().catch("friendly"),
  response_length: z.string().catch("balanced"),
  instructions: z.string().catch(""),
  knowledge: z.string().catch(""),
  greeting: z.string().catch(""),
  starters: z.array(z.string()).catch([]),
  reply_language: z.string().catch(""),
  focus: z.string().catch(""),
  off_topic_reply: z.string().catch(""),
});
export type SharedConfig = z.infer<typeof sharedConfigSchema>;

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export const PREVIEW_LIMIT_MESSAGES = {
  visitor: `You've used today's ${PREVIEW_PER_VISITOR} preview messages for this agent. Fork it to keep chatting with your own copy.`,
  agent: "This agent's preview has answered all it can for today. Fork it to chat with your own copy.",
} as const;
