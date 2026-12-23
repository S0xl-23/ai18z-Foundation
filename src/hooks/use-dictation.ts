import { useCallback, useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { MAX_DICTATION_SECONDS } from "@/lib/chat-shared";

export type DictationState = "idle" | "recording" | "transcribing";

/**
 * Records the microphone and turns the recording into text on the server.
 * `start` must be called from a click so the browser can ask for the microphone.
 */
export function useDictation(onText: (text: string) => void) {
  const [state, setState] = useState<DictationState>("idle");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const limit = useRef(0);
  const deliver = useRef(onText);
  deliver.current = onText;
  const alive = useRef(true);

  const release = useCallback(() => {
    window.clearTimeout(limit.current);
    recorder.current?.stream.getTracks().forEach((track) => track.stop());
    recorder.current = null;
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const active = recorder.current;
      if (active) {
        // Leaving the page drops the recording instead of sending it.
        active.ondataavailable = null;
        active.onstop = null;
        if (active.state !== "inactive") active.stop();
      }
      release();
    };
  }, [release]);

  const transcribe = useCallback(async (audio: Blob) => {
    try {
      const { data } = await supabase.auth.getSession();
      const body = new FormData();
      body.append("audio", audio, "recording");
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body,
      });
      const result = (await response.json().catch(() => null)) as {
        text?: string;
        error?: string;
      } | null;
      if (!alive.current) return;
      if (!response.ok) {
        setError(result?.error ?? "Your recording couldn't be turned into text. Try again.");
      } else if (!result?.text) {
        setError("I couldn't hear anything. Try again a little closer to the microphone.");
      } else {
        deliver.current(result.text);
      }
    } catch {
      if (alive.current) setError("Your recording couldn't be sent. Check your connection.");
    } finally {
      if (alive.current) setState("idle");
    }
  }, []);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (recorder.current) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser can't record from the microphone.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Allow microphone access in your browser to speak your message.");
      return;
    }
    if (!alive.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const active = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    active.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    active.onstop = () => {
      const audio = new Blob(chunks, { type: active.mimeType || "audio/webm" });
      release();
      if (audio.size === 0) {
        setState("idle");
        setError("Nothing was recorded. Try again.");
        return;
      }
      setState("transcribing");
      void transcribe(audio);
    };
    recorder.current = active;
    active.start();
    setState("recording");
    limit.current = window.setTimeout(stop, MAX_DICTATION_SECONDS * 1000);
  }, [release, stop, transcribe]);

  return { state, error, start, stop };
}
