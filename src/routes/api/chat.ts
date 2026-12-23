import { createFileRoute } from "@tanstack/react-router";

// Streams one assistant reply for a conversation; the caller is verified inside the handler.
export const Route = createFileRoute("/api/chat")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleChatRequest } = await import("@/lib/chat.server");
        return handleChatRequest(request);
      },
    },
  },
});
