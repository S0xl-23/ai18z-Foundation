import type { CSSProperties } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Wand2 } from "lucide-react";

import { CodeBlock } from "@/components/code-block";
import { AgentDifference, AGENT_DIFFERENCE_ANSWER } from "@/components/agent-difference";
import { FlowField } from "@/components/flow-field";
import { Reveal } from "@/components/reveal";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { AGENT_EXAMPLES } from "@/lib/agent-examples";
import { EXPORT_CURL, EXPORT_SETUP, agentManifest } from "@/lib/agent-export";
import { DEPLOY_CODE_PLACEHOLDER, DEPLOY_CURL, DEPLOY_NODE } from "@/lib/deploy-example";
import { embedSnippet } from "@/lib/shared-agent-shared";
import {
  MAX_AGENTS,
  MAX_AGENT_GREETING,
  MAX_AGENT_INSTRUCTIONS,
  MAX_AGENT_KNOWLEDGE,
  MAX_AGENT_NAME,
  MEMORY_MESSAGES,
  RESPONSE_LENGTHS,
  TONES,
} from "@/lib/chat-shared";

const TITLE = "Build your own AI agent: the ai18z tutorial";
const DESCRIPTION =
  "Learn how ai18z differs from agents in ChatGPT, then build, share, embed, fork or self-host your own agent with this step-by-step tutorial.";

const FAQ = [
  {
    q: "How is ai18z different from agents in ChatGPT?",
    a: AGENT_DIFFERENCE_ANSWER,
  },
  {
    q: "Is ai18z free to start?",
    a: "Yes. Create an account and build your first agent without paying anything.",
  },
  {
    q: "Do I need to confirm my email?",
    a: "No. Sign up with an email and password, or with Google, and you go straight to the builder.",
  },
  {
    q: "Can I have more than one agent?",
    a: `Yes. One account can keep up to ${MAX_AGENTS} agents, such as a writing coach and a study partner, and you pick which one answers each new conversation.`,
  },
  {
    q: "Can I change an agent after saving it?",
    a: "Yes. Open Your agents, then an agent’s settings, to rename it, change its tone or length, rewrite its instructions, knowledge or opening message, or delete it.",
  },
  {
    q: "Does my agent run on a custom-trained model?",
    a: "No. Every agent answers through the same real language model. What makes it yours is the character you write and the memory of your conversations.",
  },
  {
    q: "Can I run my agent without ai18z?",
    a: "Yes. Download it from its settings and run it on your own server. The download holds its character and a small server; the language model is one you connect yourself, from a provider or on your own machine.",
  },
  {
    q: "Can other people use my agent?",
    a: "Turn on its public link to let visitors chat, embed its chat box on your site or call its hosted API. That link does not reveal its instructions. Separately, you can publish a version in the Community for people to preview and fork; that shares the settings you explicitly publish.",
  },
  {
    q: "Can my agent browse the web or act on its own?",
    a: "Not today. An agent thinks and answers in conversation. It does not browse, run code or take actions for you.",
  },
  {
    q: "Who can see my agents and conversations?",
    a: "Your private agents and conversations belong to your account. A public link lets visitors talk to an agent without seeing its instructions. Publishing to the Community shares only the version and creator profile you choose to publish; knowledge is included only if you opt in. Private conversations are not published.",
  },
];

export const Route = createFileRoute("/about")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }),
      },
    ],
  }),
  component: AboutPage,
});

const LAYER = [
  {
    mark: "01",
    name: "Character",
    text: "You write who the agent is: its name, its tone, how much it says and the instructions it follows. That becomes the voice of every answer.",
  },
  {
    mark: "02",
    name: "Memory",
    text: "Before it replies, the agent is reminded of what was said in its earlier conversations, so it picks up where you left off.",
  },
  {
    mark: "03",
    name: "Inference",
    text: "Character, memory and your message meet a real language model. The answer is written for you, word by word, as you watch.",
  },
  {
    mark: "04",
    name: "History",
    text: "Both sides of the conversation are saved to your account, and become the memory the next answer draws on.",
  },
];

type GuideStep = {
  name: string;
  text: string;
  chips?: string[];
  code?: { label: string; text: string };
};

const BUILD: GuideStep[] = [
  {
    name: "Create your account",
    text: "Press Build your agent and sign up with an email and password, or continue with Google. There is no confirmation email to wait for: you land in the builder straight away.",
  },
  {
    name: "Name your agent",
    text: `Pick a name of up to ${MAX_AGENT_NAME} characters. It is how the agent introduces itself and how you tell your agents apart in the chat.`,
  },
  {
    name: "Choose how it talks",
    text: "Set a tone and a response length. These shape every answer, so a direct, short agent and a friendly, detailed one feel like different minds.",
    chips: [...TONES.map((tone) => tone.label), ...RESPONSE_LENGTHS.map((length) => length.label)],
  },
  {
    name: "Write its instructions",
    text: `This is the part that makes it yours. In up to ${MAX_AGENT_INSTRUCTIONS.toLocaleString("en")} characters, say what the agent is for and how it should answer. Start from an example in the builder if a blank page is hard.`,
  },
  {
    name: "Give it knowledge",
    text: `Optional. Paste up to ${MAX_AGENT_KNOWLEDGE.toLocaleString("en")} characters of facts it should answer from: prices, opening hours, a product sheet, your own notes. It uses them in every conversation, and says so when they don’t cover a question instead of guessing.`,
    code: {
      label: "Knowledge",
      text: "We open 9 to 5, Monday to Friday.\nStandard shipping takes 3 to 5 working days and costs 4.90.\nReturns are free within 30 days with the order number.",
    },
  },
  {
    name: "Write its opening message",
    text: `Optional. Up to ${MAX_AGENT_GREETING} characters that visitors read first on the agent’s public page and website chat box, so they know what to ask.`,
    code: { label: "Opening message", text: "Hi, I’m Juno. Ask me about orders, shipping or returns." },
  },
  {
    name: "Save and start talking",
    text: "Saving opens your first conversation with the agent. Type your message or speak it, and watch the answer arrive in the character you wrote.",
  },
];

// One agent followed through the whole tutorial, shown exactly as its download stores it.
const SAMPLE_AGENT = {
  name: "Juno",
  tone: "professional",
  responseLength: "short",
  instructions:
    "Act as the support agent for a small online shop. Answer only from the knowledge I gave you. If the answer isn't there, say so and ask the visitor to email help@example.com.",
  knowledge:
    "We open 9 to 5, Monday to Friday.\nStandard shipping takes 3 to 5 working days and costs 4.90.\nReturns are free within 30 days with the order number.",
  greeting: "Hi, I’m Juno. Ask me about orders, shipping or returns.",
};
const SAMPLE_AGENT_JSON = JSON.stringify(agentManifest(SAMPLE_AGENT), null, 2);
const SAMPLE_EMBED = embedSnippet(DEPLOY_CODE_PLACEHOLDER, SAMPLE_AGENT.name);

const BEFORE_AFTER = [
  {
    label: "Too vague",
    text: "Be a helpful support bot and be nice to customers.",
  },
  {
    label: "Works",
    text: SAMPLE_AGENT.instructions,
  },
];

const CODE_STEPS: GuideStep[] = [
  {
    name: "Turn on its public link",
    text: "In the agent’s settings, turn on the public link. That one switch gives it a chat page, a chat box for your site and an address your code can call. The long code at the end of the link names the agent.",
  },
  {
    name: "Paste the chat box into a page",
    text: "The quickest way onto your own site: one line of HTML. The agent answers inside the frame; your page stays yours.",
    code: { label: "Website chat box", text: SAMPLE_EMBED },
  },
  {
    name: "Ask it from a terminal",
    text: "Send the conversation so far, ending with the visitor’s message. The answer streams back as plain text. No key is needed; keep the agent code on your server.",
    code: { label: "One request", text: DEPLOY_CURL },
  },
  {
    name: "Call it from your server",
    text: "The same request from Node. ai18z stores none of these conversations, so your code keeps the history and sends it along each time.",
    code: { label: "server.js", text: DEPLOY_NODE },
  },
  {
    name: "Or run your own copy",
    text: "Download the agent from its settings and it runs on your own server, with the model you choose and no daily limits. Its API takes the same messages.",
    code: { label: "Your own copy", text: `${EXPORT_SETUP}\n\n${EXPORT_CURL}` },
  },
];

const TIPS = [
  {
    name: "Give it a role",
    text: "Open with who it is for you: “Act as my writing coach.” One clear role beats a list of traits.",
  },
  {
    name: "Say what comes first",
    text: "Order matters. “Look for bugs first, then readability” tells it where to spend its attention.",
  },
  {
    name: "Shape the answer",
    text: "Describe the reply you want back: one line, a short list, a corrected version followed by the reason.",
  },
  {
    name: "Name what to avoid",
    text: "If something annoys you, such as long introductions or hedging, say so. It will leave it out.",
  },
];

const MEMORY = [
  {
    name: "Each agent keeps its own",
    text: "An agent recalls only the conversations you had with it. Your study partner does not hear what you told your code reviewer.",
  },
  {
    name: "Recent things, not everything",
    text: `Before each reply the agent is reminded of the ${MEMORY_MESSAGES} most recent messages from its other conversations, on top of the conversation you are in.`,
  },
  {
    name: "You stay in control",
    text: "Memory comes from your saved conversations. Delete a conversation and the agent no longer draws on it.",
  },
];

const PRINCIPLES = [
  {
    name: "Yours",
    text: "Agents belong to the account that made them. Nobody else can read your agents, your conversations or your profile.",
  },
  {
    name: "Quiet",
    text: "No feeds, no noise. An agent speaks when you speak to it, by typing or by voice, and stays out of the way otherwise.",
  },
  {
    name: "Honest",
    text: "An agent thinks and answers in conversation, from its character, its knowledge and its memory. It does not browse, run code or act on its own, and it won’t pretend to.",
  },
];

function AboutPage() {
  return (
    <div className="route-enter relative min-h-screen bg-background text-foreground">
      <FlowField />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <SiteHeader />

      <main id="main" className="relative z-10">
        <section data-flow="hero" className="shell pb-20 pt-14 lg:pb-28 lg:pt-20">
          <p className="eyebrow arrive flex items-center gap-3">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />A quiet signal ·
            The guide
          </p>
          <h1 className="display text-hero mt-6 max-w-5xl">
            <span className="rise-line">The inference layer</span>
            <span className="rise-line text-soft" style={{ "--i": 1 } as CSSProperties}>
              for your own agents.
            </span>
          </h1>
          <p
            className="text-lede arrive mt-8 max-w-xl text-soft"
            style={{ "--i": 2 } as CSSProperties}
          >
            ai18z is the part that thinks. You decide who your agent is; ai18z turns that, and
            everything you’ve told it, into each answer. This tutorial builds one from the first
            name to the first reply, then takes it into your own code and onto your own server.
          </p>
          <div
            className="arrive mt-10 flex flex-wrap items-center gap-4"
            style={{ "--i": 3 } as CSSProperties}
          >
            <Button asChild size="lg" className="h-12" data-magnetic>
              <Link
                to="/builder"
                onClick={() =>
                  window.__lovableEvents?.track?.("project.build_agent_clicked", {
                    source: "guide_hero",
                  })
                }
              >
                <Wand2 />
                Build your agent <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12" data-magnetic>
              <Link to="/" hash="demo">
                Try the live demo
              </Link>
            </Button>
          </div>
          <nav aria-label="In this guide" className="arrive mt-12" style={{ "--i": 4 } as CSSProperties}>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-soft">
              {[
                ["#difference", "ai18z vs ChatGPT"],
                ["#layer", "How an answer is made"],
                ["#build", "Build an agent"],
                ["#instructions", "Write instructions"],
                ["#memory", "Memory"],
                ["#anatomy", "Inside an agent"],
                ["#code", "Use it from code"],
                ["#questions", "Questions"],
              ].map(([href, label]) => (
                <li key={href}>
                  <a href={href} className="underline-offset-4 hover:text-foreground hover:underline">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        <AgentDifference detailed />

        <section
          id="layer"
          data-flow="memory"
          className="shell scroll-mt-8 border-t border-border py-14 lg:py-20"
          aria-labelledby="layer-title"
        >
          <Reveal>
            <p className="eyebrow">Inside one answer</p>
            <h2 id="layer-title" className="display text-display-m mt-6 max-w-2xl">
              What happens between your question and its reply.
            </h2>
          </Reveal>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {LAYER.map((step, index) => (
              <li key={step.name}>
                <Reveal order={index} className="border-t border-rule pt-6">
                  <p className="eyebrow text-signal">{step.mark}</p>
                  <h3 className="mt-4 text-xl font-medium">{step.name}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-soft">{step.text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="build"
          className="scroll-mt-8 border-y border-border bg-card"
          aria-labelledby="build-title"
        >
          <div className="shell py-14 lg:py-20">
            <Reveal>
              <p className="eyebrow">Step by step</p>
              <h2 id="build-title" className="display text-display-m mt-6 max-w-2xl">
                Build an agent in seven steps.
              </h2>
              <p className="text-lede mt-6 max-w-xl text-soft">
                It takes a couple of minutes. Everything here can be changed later from the
                agent’s settings.
              </p>
            </Reveal>
            <ol className="mt-10 grid gap-0">
              {BUILD.map((step, index) => (
                <li key={step.name}>
                  <Reveal
                    order={index}
                    className="grid gap-3 border-t border-rule py-6 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-6"
                  >
                    <p className="eyebrow text-signal">Step {index + 1}</p>
                    <div className="min-w-0 max-w-2xl">
                      <h3 className="text-xl font-medium">{step.name}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-soft">{step.text}</p>
                      {step.chips ? (
                        <ul className="mt-4 flex flex-wrap gap-2">
                          {step.chips.map((chip) => (
                            <li
                              key={chip}
                              className="rounded-full border border-border px-3 py-1 text-xs text-soft"
                            >
                              {chip}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {step.code ? <CodeBlock label={step.code.label} code={step.code.text} /> : null}
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
            <Button asChild className="mt-8" data-magnetic>
              <Link
                to="/builder"
                onClick={() =>
                  window.__lovableEvents?.track?.("project.build_agent_clicked", {
                    source: "guide_steps",
                  })
                }
              >
                <Wand2 />
                Open the builder <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </section>

        <section
          id="instructions"
          className="shell scroll-mt-8 py-14 lg:py-20"
          aria-labelledby="instructions-title"
        >
          <Reveal>
            <p className="eyebrow">The character you write</p>
            <h2 id="instructions-title" className="display text-display-m mt-6 max-w-2xl">
              Instructions that work.
            </h2>
            <p className="text-lede mt-6 max-w-xl text-soft">
              Instructions are the signal the layer carries into every answer. A few plain
              sentences do more than a page of rules.
            </p>
          </Reveal>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {TIPS.map((tip, index) => (
              <Reveal key={tip.name} order={index} className="border-t border-rule pt-6">
                <h3 className="text-xl font-medium">{tip.name}</h3>
                <p className="mt-3 text-sm leading-relaxed text-soft">{tip.text}</p>
              </Reveal>
            ))}
          </div>
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            {BEFORE_AFTER.map((item, index) => (
              <Reveal key={item.label} order={index} className="min-w-0">
                <CodeBlock label={item.label} code={item.text} />
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-12">
            <p className="eyebrow">{AGENT_EXAMPLES.length} ready-made agents to start from</p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-soft">
              Each one is a button in the builder. Picking it fills in the instructions, tone and
              length; change anything before you save.
            </p>
          </Reveal>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {AGENT_EXAMPLES.map((example, index) => (
              <Reveal
                key={example.label}
                order={index % 3}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <h3 className="text-base font-medium">{example.label}</h3>
                <p className="eyebrow mt-2">
                  {TONES.find((tone) => tone.value === example.tone)?.label} ·{" "}
                  {RESPONSE_LENGTHS.find((length) => length.value === example.responseLength)?.label}
                </p>
                <p className="mt-3 font-mono text-sm leading-relaxed text-soft">{example.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section
          id="memory"
          data-flow="memory"
          className="shell scroll-mt-8 border-t border-border py-14 lg:py-20"
          aria-labelledby="memory-title"
        >
          <Reveal>
            <p className="eyebrow">What it remembers</p>
            <h2 id="memory-title" className="display text-display-m mt-6 max-w-2xl">
              It picks up where you left off.
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {MEMORY.map((item, index) => (
              <Reveal key={item.name} order={index} className="border-t border-rule pt-6">
                <h3 className="text-xl font-medium">{item.name}</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-soft">{item.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section
          id="anatomy"
          className="scroll-mt-8 border-t border-border bg-card"
          aria-labelledby="anatomy-title"
        >
          <div className="shell py-14 lg:py-20">
            <Reveal>
              <p className="eyebrow">Inside an agent</p>
              <h2 id="anatomy-title" className="display text-display-m mt-6 max-w-2xl">
                What you built, as a file.
              </h2>
              <p className="text-lede mt-6 max-w-2xl text-soft">
                An agent is small enough to read. This is Juno, the support agent from the steps
                above, exactly as its download stores it. The first fields are what you typed;{" "}
                <code className="font-mono text-base">systemPrompt</code> is what the model is
                told before every reply.
              </p>
            </Reveal>
            <Reveal className="max-w-4xl">
              <CodeBlock label="agent.json" code={SAMPLE_AGENT_JSON} />
            </Reveal>
          </div>
        </section>

        <section
          id="code"
          data-flow="tools"
          className="shell scroll-mt-8 py-14 lg:py-20"
          aria-labelledby="code-title"
        >
          <Reveal>
            <p className="eyebrow">Beyond the chat</p>
            <h2 id="code-title" className="display text-display-m mt-6 max-w-2xl">
              Use your agent from code.
            </h2>
            <p className="text-lede mt-6 max-w-xl text-soft">
              The agent you built is not tied to this site. Replace{" "}
              <code className="font-mono text-base">{DEPLOY_CODE_PLACEHOLDER}</code> with your
              agent’s code and these run as written.
            </p>
          </Reveal>
          <ol className="mt-10 grid gap-0">
            {CODE_STEPS.map((step, index) => (
              <li key={step.name}>
                <Reveal className="grid gap-3 border-t border-rule py-6 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-6">
                  <p className="eyebrow text-signal">Step {index + 1}</p>
                  <div className="min-w-0 max-w-3xl">
                    <h3 className="text-xl font-medium">{step.name}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-soft">{step.text}</p>
                    {step.code ? <CodeBlock label={step.code.label} code={step.code.text} /> : null}
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
          <Button asChild variant="outline" className="mt-8" data-magnetic>
            <Link to="/deploy">
              The full Deploy guide <ArrowUpRight />
            </Link>
          </Button>
        </section>

        <section className="border-y border-border bg-card" aria-labelledby="principles">
          <div className="shell py-14 lg:py-20">
            <Reveal>
              <p className="eyebrow">How it behaves</p>
              <h2 id="principles" className="display text-display-m mt-6 max-w-2xl">
                An intelligence of your own.
              </h2>
            </Reveal>
            <div className="mt-10 grid gap-8 sm:grid-cols-3">
              {PRINCIPLES.map((item, index) => (
                <Reveal key={item.name} order={index} className="border-t border-rule pt-6">
                  <h3 className="text-xl font-medium">{item.name}</h3>
                  <p className="mt-3 max-w-sm text-sm leading-relaxed text-soft">{item.text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section
          id="questions"
          className="shell scroll-mt-8 py-14 lg:py-20"
          aria-labelledby="questions-title"
        >
          <Reveal>
            <p className="eyebrow">Questions</p>
            <h2 id="questions-title" className="display text-display-m mt-6 max-w-2xl">
              Before you build.
            </h2>
          </Reveal>
          <dl className="mt-10 grid gap-x-10 lg:grid-cols-2">
            {FAQ.map((item) => (
              <div key={item.q} className="border-t border-rule py-6">
                <dt className="text-lg font-medium">{item.q}</dt>
                <dd className="mt-3 max-w-xl text-sm leading-relaxed text-soft">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Reveal
          as="section"
          data-flow="tools"
          className="shell border-t border-border py-14 lg:py-20"
        >
          <p className="eyebrow">Start here</p>
          <h2 className="display text-display-m mt-6 max-w-2xl">
            Write its instructions. Hear it answer.
          </h2>
          <p className="text-lede mt-6 max-w-xl text-soft">
            Create a free account, describe your agent, and start your first conversation with it.
          </p>
          <Button asChild className="mt-7" data-magnetic>
            <Link
              to="/builder"
              onClick={() =>
                window.__lovableEvents?.track?.("project.build_agent_clicked", {
                  source: "guide_footer",
                })
              }
            >
              <Wand2 />
              Build your agent <ArrowUpRight />
            </Link>
          </Button>
        </Reveal>
      </main>

      <SiteFooter />
    </div>
  );
}
