import { createFileRoute } from "@tanstack/react-router";

// Answers a visitor trying a published agent on its Community page. There is no caller to
// verify: the agent must be published, daily limits are enforced before any AI usage, only the
// settings its creator shared are used, and the only thing returned is the reply text.
export const Route = createFileRoute("/api/public/community-preview")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleCommunityPreview } = await import("@/lib/community.server");
        return handleCommunityPreview(request);
      },
    },
  },
});
