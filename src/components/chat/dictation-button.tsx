import { LoaderCircle, Mic, Square } from "lucide-react";

import { PromptInputButton, usePromptInputController } from "@/components/ai-elements/prompt-input";
import { useDictation } from "@/hooks/use-dictation";
import { appendDictation } from "@/lib/chat-shared";

/** Speak instead of typing: the spoken words are added to the message box, ready to edit or send. */
export function DictationButton({ disabled }: { disabled: boolean }) {
  const { textInput } = usePromptInputController();
  const { state, error, start, stop } = useDictation((spoken) => {
    textInput.setInput(appendDictation(textInput.value, spoken));
  });

  const label =
    state === "recording"
      ? "Stop recording"
      : state === "transcribing"
        ? "Turning your voice into text"
        : "Speak your message";

  return (
    <div className="flex min-w-0 items-center gap-2">
      <PromptInputButton
        aria-label={label}
        title={label}
        aria-pressed={state === "recording"}
        disabled={disabled || state === "transcribing"}
        onClick={() => (state === "recording" ? stop() : void start())}
        className={state === "recording" ? "bg-destructive/10 text-destructive" : undefined}
      >
        {state === "recording" ? (
          <Square className="fill-current" />
        ) : state === "transcribing" ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <Mic />
        )}
      </PromptInputButton>
      <p aria-live="polite" className="min-w-0 truncate text-xs text-muted-foreground">
        {state === "recording" ? (
          "Listening… press stop when you’re done"
        ) : state === "transcribing" ? (
          "Writing down what you said…"
        ) : error ? (
          <span role="alert" className="text-destructive">
            {error}
          </span>
        ) : null}
      </p>
    </div>
  );
}
