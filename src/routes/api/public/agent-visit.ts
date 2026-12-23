import { createFileRoute } from "@tanstack/react-router";

// Counts a visitor opening a shared agent's public page or chat box. There is no caller to
// verify: it only works for agents with sharing on, counts each visitor once per agent per day,
// and returns nothing.
export const Route = createFileRoute("/api/public/agent-visit")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleSharedAgentVisit } = await import("@/lib/shared-agent.server");
        return handleSharedAgentVisit(request);
      },
    },
  },
});
