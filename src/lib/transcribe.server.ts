import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  transcribeAudio,
} from "@lovable.dev/ai-gateway";

import { MAX_DICTATION_BYTES } from "./chat-shared";
import { callerClient } from "./chat.server";

const json = (body: { text: string } | { error: string }, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

/** Turns one spoken recording from a signed-in person into text for the message box. */
export async function handleTranscribeRequest(request: Request): Promise<Response> {
  const caller = await callerClient(request);
  if (!caller) return json({ error: "Sign in to speak your message." }, 401);

  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof Blob) || file.size === 0) {
    return json({ error: "No recording was received. Try again." }, 400);
  }
  if (file.size > MAX_DICTATION_BYTES) {
    return json({ error: "That recording is too long. Try a shorter one." }, 413);
  }
  if (!file.type.startsWith("audio/") && !file.type.startsWith("video/webm")) {
    return json({ error: "That recording couldn't be read. Try again." }, 400);
  }

  try {
    const result = await transcribeAudio({ model: "openai/gpt-transcribe", file });
    const text = (typeof result === "string" ? result : result.text).trim();
    return json({ text });
  } catch (error) {
    console.error("[transcribe] failed", error);
    if (error instanceof PaymentRequiredError) {
      return json({ error: "Voice input is out of AI credits. Add credits, then try again." }, 402);
    }
    if (error instanceof RateLimitError) {
      return json({ error: "Voice input is busy right now. Wait a moment, then try again." }, 429);
    }
    if (error instanceof GatewayError) {
      return json({ error: "Your recording couldn't be turned into text. Try again." }, 502);
    }
    return json({ error: "Something went wrong with voice input. Try again." }, 500);
  }
}
