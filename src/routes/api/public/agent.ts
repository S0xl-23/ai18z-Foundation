import { createFileRoute } from "@tanstack/react-router";

// Answers a visitor on a shared agent's public page. There is no caller to verify: the agent
// must have sharing turned on, daily limits are enforced before any AI usage, and the only
// thing returned is the reply text.
export const Route = createFileRoute("/api/public/agent")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleSharedAgentRequest } = await import("@/lib/shared-agent.server");
        return handleSharedAgentRequest(request);
      },
    },
  },
});
