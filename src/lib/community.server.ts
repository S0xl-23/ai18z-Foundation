import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildSharedInstructions } from "./chat-shared";
import {
  PREVIEW_LIMIT_MESSAGES,
  PREVIEW_PER_AGENT,
  PREVIEW_PER_VISITOR,
  isUuid,
  sharedConfigSchema,
} from "./community-shared";
import { MAX_SHARED_MESSAGE, cleanSharedMessages } from "./shared-agent-shared";
import { plain, streamAgentReply, visitorKey } from "./shared-agent.server";

// Visitors have no account. Only agents their creator published (listed or link-only) are found,
// and only the snapshot the creator chose to share is read, never the creator's own agent.
async function findPublished(id: string) {
  const listing = await supabaseAdmin
    .from("community_agents")
    .select("id, name, description, version")
    .eq("id", id)
    .in("visibility", ["public", "unlisted"])
    .maybeSingle();
  if (listing.error) throw new Error(listing.error.message);
  return listing.data;
}

/** What a published agent's page shows in its title and link previews. */
export async function listingFace(id: string): Promise<{ name: string; description: string } | null> {
  if (!isUuid(id)) return null;
  const listing = await findPublished(id);
  return listing ? { name: listing.name, description: listing.description } : null;
}

/** One preview reply from a published agent. Nothing the visitor writes is stored. */
export async function handleCommunityPreview(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const id = fields["listingId"];
  const messages = cleanSharedMessages(fields["messages"]);
  if (!isUuid(id)) return plain("This agent isn't available.", 404);
  if (!messages) return plain(`Write a message of up to ${MAX_SHARED_MESSAGE} characters.`, 400);

  let listing: Awaited<ReturnType<typeof findPublished>>;
  let config: unknown;
  try {
    listing = await findPublished(id);
    if (!listing) return plain("This agent isn't available. Its creator may have unpublished it.", 404);
    const version = await supabaseAdmin
      .from("agent_versions")
      .select("config")
      .eq("community_agent_id", listing.id)
      .eq("version", listing.version)
      .maybeSingle();
    if (version.error) throw new Error(version.error.message);
    config = version.data?.config;
  } catch (error) {
    console.error("[community preview] lookup failed", error);
    return plain("This agent is unavailable right now. Try again in a moment.", 503);
  }
  const shared = sharedConfigSchema.safeParse(config);
  if (!shared.success) return plain("This agent isn't available.", 404);

  // Daily limits are checked and counted before any AI usage; if they can't be, nothing runs.
  const claim = await supabaseAdmin.rpc("claim_community_preview", {
    _agent: listing.id,
    _visitor: await visitorKey(request),
    _per_visitor: PREVIEW_PER_VISITOR,
    _per_agent: PREVIEW_PER_AGENT,
  });
  if (claim.error) {
    console.error("[community preview] limit check failed", claim.error);
    return plain("This agent is unavailable right now. Try again in a moment.", 503);
  }
  if (claim.data === "visitor" || claim.data === "agent") {
    return plain(PREVIEW_LIMIT_MESSAGES[claim.data], 429);
  }

  return streamAgentReply({
    label: "community preview",
    instructions: buildSharedInstructions({
      name: listing.name,
      tone: shared.data.tone,
      responseLength: shared.data.response_length,
      instructions: shared.data.instructions,
      knowledge: shared.data.knowledge,
      replyLanguage: shared.data.reply_language,
      focus: shared.data.focus,
      offTopicReply: shared.data.off_topic_reply,
    }),
    messages,
    deepThinking: false,
  });
}
