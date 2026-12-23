import { createFileRoute } from "@tanstack/react-router";

// Turns a spoken recording into text; the caller is verified inside the handler.
export const Route = createFileRoute("/api/transcribe")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleTranscribeRequest } = await import("@/lib/transcribe.server");
        return handleTranscribeRequest(request);
      },
    },
  },
});
