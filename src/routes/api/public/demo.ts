import { createFileRoute } from "@tanstack/react-router";

// Answers one homepage demo question for a visitor who isn't signed in. There is no caller to
// verify, so the handler enforces daily limits before any AI usage and returns no stored data.
export const Route = createFileRoute("/api/public/demo")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleDemoRequest } = await import("@/lib/demo.server");
        return handleDemoRequest(request);
      },
    },
  },
});
