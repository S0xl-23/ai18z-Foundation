import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import {
  PAGE_SIZE,
  bioSchema,
  compareVersions,
  listingSchema,
  releaseSchema,
  sharedConfigSchema,
  usernameSchema,
  type ListingInput,
  type ReleaseInput,
  type Sort,
} from "./community-shared";

export type Listing = {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  tags: string[];
  version: string;
  likes: number;
  forks: number;
  publishedAt: string;
  updatedAt: string;
  creator: string;
  /** Whether the signed-in person liked it; false for visitors. */
  liked: boolean;
};

export type GalleryFilters = { q: string; category: string; sort: Sort; creator: string };

/** The public gallery, a page at a time. */
export const galleryQuery = (filters: GalleryFilters) =>
  infiniteQueryOptions({
    queryKey: ["community", "list", filters],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<Listing[]> => {
      const { data, error } = await supabase.rpc("community_list", {
        _q: filters.q,
        _category: filters.category,
        _sort: filters.sort,
        _creator: filters.creator,
        _limit: PAGE_SIZE,
        _offset: pageParam,
      });
      if (error) throw new Error(error.message);
      return data.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        category: row.category,
        icon: row.icon,
        tags: row.tags,
        version: row.version,
        likes: row.likes,
        forks: row.forks,
        publishedAt: row.published_at,
        updatedAt: row.updated_at,
        creator: row.creator,
        liked: row.liked,
      }));
    },
    getNextPageParam: (last, pages) =>
      last.length === PAGE_SIZE ? pages.length * PAGE_SIZE : undefined,
  });

const detailSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  icon: z.string(),
  tags: z.array(z.string()),
  visibility: z.string(),
  version: z.string(),
  likes: z.number(),
  forks: z.number(),
  published_at: z.string(),
  updated_at: z.string(),
  creator: z.string(),
  is_owner: z.boolean().nullable(),
  source_agent_id: z.string().nullable().optional(),
  liked: z.boolean(),
  config: sharedConfigSchema,
  versions: z
    .array(
      z.object({
        version: z.string(),
        notes: z.string(),
        created_at: z.string(),
        changes: z.array(z.string()),
      }),
    )
    .nullable(),
});

export type ListingDetail = Listing & {
  visibility: string;
  isOwner: boolean;
  /** The creator's own agent behind this listing; only the creator is told. */
  sourceAgentId: string | null;
  config: z.infer<typeof sharedConfigSchema>;
  versions: { version: string; notes: string; createdAt: string; changes: string[] }[];
};

/** One published agent's public page, or null when it is unpublished, deleted or never existed. */
export const listingQuery = (id: string) =>
  queryOptions({
    queryKey: ["community", "agent", id],
    queryFn: async (): Promise<ListingDetail | null> => {
      const { data, error } = await supabase.rpc("community_agent", { _id: id });
      if (error) throw new Error(error.message);
      if (!data) return null;
      const row = detailSchema.parse(data);
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        category: row.category,
        icon: row.icon,
        tags: row.tags,
        version: row.version,
        likes: row.likes,
        forks: row.forks,
        publishedAt: row.published_at,
        updatedAt: row.updated_at,
        creator: row.creator,
        liked: row.liked,
        visibility: row.visibility,
        isOwner: row.is_owner === true,
        sourceAgentId: row.source_agent_id ?? null,
        config: row.config,
        versions: (row.versions ?? [])
          .map((item) => ({
            version: item.version,
            notes: item.notes,
            createdAt: item.created_at,
            changes: item.changes,
          }))
          .sort((a, b) => compareVersions(b.version, a.version)),
      };
    },
  });

const creatorSchema = z.object({
  username: z.string(),
  bio: z.string(),
  joined: z.string(),
  agents: z.number(),
  likes: z.number(),
  forks: z.number(),
});
export type Creator = z.infer<typeof creatorSchema>;

export const creatorQuery = (username: string) =>
  queryOptions({
    queryKey: ["community", "creator", username],
    queryFn: async (): Promise<Creator | null> => {
      const { data, error } = await supabase.rpc("creator_profile", { _username: username });
      if (error) throw new Error(error.message);
      return data ? creatorSchema.parse(data) : null;
    },
  });

// ── The signed-in person's own side ─────────────────────────────────────────
export type CreatorProfile = { username: string; bio: string };

export const myCreatorProfileQuery = queryOptions({
  queryKey: ["community", "me"],
  queryFn: async (): Promise<CreatorProfile | null> => {
    const { data, error } = await supabase.from("creator_profiles").select("username, bio").maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },
});

export class UsernameTakenError extends Error {}

export async function saveCreatorProfile(input: CreatorProfile, exists: boolean): Promise<void> {
  const values = { username: usernameSchema.parse(input.username), bio: bioSchema.parse(input.bio) };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("You are signed out.");
  const result = exists
    ? await supabase
        .from("creator_profiles")
        .update({ ...values, updated_at: new Date().toISOString() })
        .eq("user_id", auth.user.id)
    : await supabase.from("creator_profiles").insert(values);
  if (result.error) {
    if (result.error.code === "23505") throw new UsernameTakenError("That username is taken. Pick another.");
    throw new Error(result.error.message);
  }
}

export type MyListing = {
  id: string;
  agentId: string | null;
  name: string;
  description: string;
  category: string;
  icon: string;
  tags: string[];
  visibility: string;
  version: string;
  likes: number;
  forks: number;
  updatedAt: string;
};

export const myListingsQuery = queryOptions({
  queryKey: ["community", "mine"],
  queryFn: async (): Promise<MyListing[]> => {
    const { data, error } = await supabase
      .from("community_agents")
      .select("id, agent_id, name, description, category, icon, tags, visibility, version, likes_count, forks_count, updated_at")
      .order("published_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data.map((row) => ({
      id: row.id,
      agentId: row.agent_id,
      name: row.name,
      description: row.description,
      category: row.category,
      icon: row.icon,
      tags: row.tags,
      visibility: row.visibility,
      version: row.version,
      likes: row.likes_count,
      forks: row.forks_count,
      updatedAt: row.updated_at,
    }));
  },
});

export type Fork = {
  agentId: string;
  /** The original's page, or null once its creator deleted it. */
  listingId: string | null;
  version: string;
  sourceName: string;
  sourceCreator: string;
  createdAt: string;
};

export const myForksQuery = queryOptions({
  queryKey: ["community", "forks"],
  queryFn: async (): Promise<Fork[]> => {
    const { data, error } = await supabase
      .from("agent_forks")
      .select("agent_id, community_agent_id, version, source_name, source_creator, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data.map((row) => ({
      agentId: row.agent_id,
      listingId: row.community_agent_id,
      version: row.version,
      sourceName: row.source_name,
      sourceCreator: row.source_creator,
      createdAt: row.created_at,
    }));
  },
});

const PUBLISH_ERRORS: Record<string, string> = {
  creator_profile_required: "Choose a creator username first.",
  version_format: "Write the version like 1.0 or 1.2.1.",
  version_not_newer: "The new version must be higher than the one already published.",
  agent_not_found: "This agent doesn't exist any more.",
  sign_in_required: "Sign in to continue.",
  listing_not_found: "This agent is no longer available.",
};
const AGENT_LIMIT = "This account has as many agents as it can keep.";

/** A message people can read for anything that goes wrong in the gallery. */
export function communityErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof UsernameTakenError) return error.message;
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? fallback;
  if (error instanceof Error) {
    if (error.message.includes(AGENT_LIMIT)) {
      return "Your account is full. Delete an agent or add room with credits, then fork again.";
    }
    const known = Object.entries(PUBLISH_ERRORS).find(([code]) => error.message.includes(code));
    if (known) return known[1];
  }
  return fallback;
}

/** A listing as the form holds it, before the category and icon are checked. */
export type ListingDraft = Omit<ListingInput, "category" | "icon" | "visibility"> & {
  category: string;
  icon: string;
  visibility: string;
};

/** Publishes an agent for the first time, or a new version of it. Returns the listing's id. */
export async function publishAgent(
  agentId: string,
  listing: ListingDraft,
  release: ReleaseInput,
): Promise<string> {
  const details = listingSchema.parse(listing);
  const version = releaseSchema.parse(release);
  const { data, error } = await supabase.rpc("publish_agent", {
    _agent: agentId,
    _name: details.name,
    _description: details.description,
    _category: details.category,
    _icon: details.icon,
    _tags: details.tags,
    _visibility: details.visibility,
    _version: version.version,
    _notes: version.notes,
    _share_knowledge: version.shareKnowledge,
  });
  if (error) throw new Error(error.message);
  return data;
}

/** Changes how a published agent is listed without publishing a new version. */
export async function updateListing(
  id: string,
  listing: ListingDraft,
  options: { withVisibility: boolean },
): Promise<void> {
  const { visibility, ...details } = listingSchema.parse(listing);
  const { error } = await supabase
    .from("community_agents")
    // An unpublished agent stays unpublished when only its details are edited.
    .update(options.withVisibility ? { ...details, visibility } : details)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/** Takes a published agent out of the gallery, or puts it back; nothing is deleted. */
export async function setListingVisibility(id: string, visibility: "public" | "unlisted" | "private"): Promise<void> {
  const { error } = await supabase.from("community_agents").update({ visibility }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteListing(id: string): Promise<void> {
  const { error } = await supabase.from("community_agents").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

const forkSchema = z.object({ agent_id: z.string(), trimmed: z.boolean() });

/** Copies a published agent into the signed-in person's account. */
export async function forkListing(id: string): Promise<{ agentId: string; trimmed: boolean }> {
  const { data, error } = await supabase.rpc("fork_community_agent", { _id: id });
  if (error) throw new Error(error.message);
  const result = forkSchema.parse(data);
  return { agentId: result.agent_id, trimmed: result.trimmed };
}

/** Likes or unlikes; returns the agent's like count afterwards. */
export async function setLike(id: string, liked: boolean): Promise<number> {
  const { data, error } = await supabase.rpc("set_agent_like", { _id: id, _liked: liked });
  if (error) throw new Error(error.message);
  return data;
}
