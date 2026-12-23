import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { AgentInput, AgentSizes } from "@/lib/agents";
import {
  MAX_AGENT_FOCUS,
  MAX_AGENT_GREETING,
  MAX_AGENT_INSTRUCTIONS,
  MAX_AGENT_KNOWLEDGE,
  MAX_AGENT_NAME,
  MAX_OFF_TOPIC_REPLY,
  MAX_REPLY_LANGUAGE,
  MAX_STARTERS,
  MAX_STARTER_LENGTH,
  RESPONSE_LENGTHS,
  TONES,
} from "@/lib/chat-shared";
import { cn } from "@/lib/utils";

const BASIC_SIZES: AgentSizes = {
  maxInstructions: MAX_AGENT_INSTRUCTIONS,
  maxKnowledge: MAX_AGENT_KNOWLEDGE,
};

type Option<V extends string> = { value: V; label: string; hint: string };

/** A set of cards where exactly one is chosen. */
export function ChoiceGroup<V extends string>({
  label,
  value,
  options,
  onChange,
  columns = "sm:grid-cols-2",
}: {
  label: string;
  value: V;
  options: readonly Option<V>[];
  onChange: (value: V) => void;
  columns?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div role="radiogroup" aria-label={label} className={cn("grid gap-2", columns)}>
        {options.map((option) => {
          const chosen = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => onChange(option.value)}
              className={cn(
                "rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden",
                chosen
                  ? "border-primary bg-signal-wash"
                  : "border-border bg-card hover:border-rule-bright",
              )}
            >
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="block text-xs text-muted-foreground">{option.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Name, tone, response length and, optionally, standing instructions for one agent. */
export function AgentFields({
  idPrefix,
  value,
  onChange,
  withInstructions = true,
  sizes = BASIC_SIZES,
}: {
  idPrefix: string;
  value: AgentInput;
  onChange: (value: AgentInput) => void;
  withInstructions?: boolean;
  /** Longer limits for an agent on a higher tier. */
  sizes?: AgentSizes;
}) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-name`}>Agent name</Label>
        <Input
          id={`${idPrefix}-name`}
          value={value.name}
          maxLength={MAX_AGENT_NAME}
          placeholder="Nova"
          required
          onChange={(event) => onChange({ ...value, name: event.target.value })}
        />
      </div>
      <ChoiceGroup
        label="Tone"
        value={value.tone}
        options={TONES}
        onChange={(tone) => onChange({ ...value, tone })}
      />
      <ChoiceGroup
        label="Response length"
        value={value.responseLength}
        options={RESPONSE_LENGTHS}
        columns="sm:grid-cols-3"
        onChange={(responseLength) => onChange({ ...value, responseLength })}
      />
      {withInstructions ? (
        <div className="grid gap-1.5">
          <Label htmlFor={`${idPrefix}-instructions`}>Instructions (optional)</Label>
          <Textarea
            id={`${idPrefix}-instructions`}
            value={value.instructions}
            maxLength={sizes.maxInstructions}
            rows={3}
            placeholder="What this agent should focus on or always do, such as “Act as my writing coach.”"
            onChange={(event) => onChange({ ...value, instructions: event.target.value })}
          />
        </div>
      ) : null}
      {withInstructions ? <AgentAbilities idPrefix={idPrefix} value={value} onChange={onChange} sizes={sizes} /> : null}
    </div>
  );
}

/** What an agent knows, and what it says first to visitors. Both are optional. */
export function AgentAbilities({
  idPrefix,
  value,
  onChange,
  sizes = BASIC_SIZES,
}: {
  idPrefix: string;
  value: AgentInput;
  onChange: (value: AgentInput) => void;
  sizes?: AgentSizes;
}) {
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-knowledge`}>Knowledge (optional)</Label>
        <p className="text-xs text-muted-foreground">
          Facts it should answer from: your prices, opening hours, a product sheet, your own notes.
          It uses them in every conversation and says so when they don’t cover a question.
        </p>
        <Textarea
          id={`${idPrefix}-knowledge`}
          value={value.knowledge}
          maxLength={sizes.maxKnowledge}
          rows={5}
          placeholder={"We open 9 to 5, Monday to Friday.\nShipping takes 3 to 5 days."}
          onChange={(event) => onChange({ ...value, knowledge: event.target.value })}
        />
        <span className="text-right text-xs text-quiet">
          {value.knowledge.length} / {sizes.maxKnowledge}
        </span>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-greeting`}>Opening message (optional)</Label>
        <p className="text-xs text-muted-foreground">
          The first thing visitors read on its public page and website chat box.
        </p>
        <Textarea
          id={`${idPrefix}-greeting`}
          value={value.greeting}
          maxLength={MAX_AGENT_GREETING}
          rows={2}
          placeholder="Hi, I’m Nova. Ask me about orders, shipping or returns."
          onChange={(event) => onChange({ ...value, greeting: event.target.value })}
        />
      </div>
    </>
  );
}

/** The settings that come with a higher tier. Shown only for an agent whose tier includes them. */
export function AgentAdvanced({
  idPrefix,
  value,
  onChange,
  deepThinking,
}: {
  idPrefix: string;
  value: AgentInput;
  onChange: (value: AgentInput) => void;
  /** Whether the agent's tier includes deeper thinking. */
  deepThinking: boolean;
}) {
  const starters = Array.from({ length: MAX_STARTERS }, (_, index) => value.starters[index] ?? "");
  return (
    <div className="grid gap-5">
      <fieldset className="grid gap-1.5">
        <legend className="text-sm font-medium">Suggested questions</legend>
        <p className="text-xs text-muted-foreground">
          Up to {MAX_STARTERS} questions visitors can tap to start, on the public page and the
          website chat box.
        </p>
        {starters.map((starter, index) => (
          <Input
            key={index}
            value={starter}
            maxLength={MAX_STARTER_LENGTH}
            aria-label={`Suggested question ${index + 1}`}
            placeholder={index === 0 ? "How long does shipping take?" : ""}
            onChange={(event) =>
              onChange({
                ...value,
                starters: starters.map((item, at) => (at === index ? event.target.value : item)),
              })
            }
          />
        ))}
      </fieldset>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-language`}>Reply language</Label>
        <p className="text-xs text-muted-foreground">
          It answers in this language whatever language people write in. Leave empty to follow them.
        </p>
        <Input
          id={`${idPrefix}-language`}
          value={value.replyLanguage}
          maxLength={MAX_REPLY_LANGUAGE}
          placeholder="Spanish"
          onChange={(event) => onChange({ ...value, replyLanguage: event.target.value })}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-focus`}>Only help with</Label>
        <p className="text-xs text-muted-foreground">
          The one subject it stays on. It won’t answer anything else. Leave empty for no limit.
        </p>
        <Textarea
          id={`${idPrefix}-focus`}
          value={value.focus}
          maxLength={MAX_AGENT_FOCUS}
          rows={2}
          placeholder="Orders, shipping and returns for our shop"
          onChange={(event) => onChange({ ...value, focus: event.target.value })}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-off-topic`}>When a question is off-topic, say</Label>
        <Textarea
          id={`${idPrefix}-off-topic`}
          value={value.offTopicReply}
          maxLength={MAX_OFF_TOPIC_REPLY}
          rows={2}
          placeholder="I can only help with orders and shipping. For anything else, email hello@example.com."
          onChange={(event) => onChange({ ...value, offTopicReply: event.target.value })}
        />
      </div>
      {deepThinking ? (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <Label htmlFor={`${idPrefix}-deep`}>Deeper thinking</Label>
            <p className="text-xs text-muted-foreground">
              It reasons longer before each answer. Better for hard questions; answers start a
              little later.
            </p>
          </div>
          <Switch
            id={`${idPrefix}-deep`}
            checked={value.deepThinking}
            onCheckedChange={(deep) => onChange({ ...value, deepThinking: deep })}
          />
        </div>
      ) : (
        <p className="text-xs text-quiet">Deeper thinking comes with the highest tier.</p>
      )}
    </div>
  );
}
