import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { Reveal } from "@/components/reveal";
import { Button } from "@/components/ui/button";

export const AGENT_DIFFERENCE_ANSWER =
  "ai18z isn’t a new language model. It’s a place to build an agent, put it on your website, call it from your own app, or download it to run on your server with a model you choose. The Community lets people publish versions and fork independent copies, while credits unlock bigger knowledge, higher shared-message limits and advanced settings. The difference is what you can do with the agent—not a promise of better answers than ChatGPT.";

const DIFFERENCES = [
  {
    number: "01",
    title: "Put it where your people are.",
    text: "Turn on a public link, embed its chat box on your website, or call the hosted API from your server. Visitors can chat through the public link or embed without an ai18z account.",
  },
  {
    number: "02",
    title: "Take a copy with you.",
    text: "Download the agent’s character and a small server. Connect your own compatible model provider or local model. That copy runs independently of ai18z; model usage and hosting are your responsibility.",
  },
  {
    number: "03",
    title: "Remix, with a history.",
    text: "Publish versions in the Community, discover other creators and fork an agent into an independent copy. Attribution stays attached, and updates to the original don’t overwrite your changes.",
  },
  {
    number: "04",
    title: "Upgrade the agent itself.",
    text: "Credits unlock larger knowledge and instructions, higher daily shared-message limits and advanced settings. Pro adds reply language, suggested questions and topic focus; Max also adds deeper thinking.",
  },
];

export function AgentDifference({ detailed = false }: { detailed?: boolean }) {
  return (
    <section
      id="difference"
      className="shell scroll-mt-8 border-t border-border py-14 lg:py-20"
      aria-labelledby="difference-title"
    >
      <Reveal>
        <p className="eyebrow">Why ai18z · Beyond the chat window</p>
        <h2 id="difference-title" className="display text-display-m mt-6 max-w-3xl">
          Not a different model. A different way to use your agent.
        </h2>
        <p className="text-lede mt-6 max-w-2xl text-soft">
          If you only want an AI conversation, ai18z and ChatGPT overlap. ai18z is for taking the
          agent further: onto your website, into your own app, onto your server, and into a
          community that can build on it.
        </p>
      </Reveal>
      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {DIFFERENCES.map((item, index) => (
          <Reveal key={item.number} order={index} className="min-w-0 border-t border-rule pt-6">
            <p className="eyebrow text-signal">{item.number}</p>
            <h3 className="mt-4 text-xl font-medium">{item.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-soft">{item.text}</p>
          </Reveal>
        ))}
      </div>
      {detailed ? (
        <Reveal className="mt-10 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <h3 className="text-xl font-medium">How does it compare to agents via ChatGPT?</h3>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-soft">
            Custom agents in ChatGPT and ai18z share the idea of giving a model instructions and
            knowledge. Those alone aren’t our differentiator. ai18z brings the builder, hosted
            sharing, website embed, downloadable server and versioned Community forks together
            in one product.
          </p>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-soft">
            OpenAI’s API and Agents SDK can also power custom agent apps. That is a code-first
            path, not the same thing as chatting with an agent inside ChatGPT. ai18z packages a
            specific build, share and remix workflow so you don’t have to assemble it yourself.
          </p>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-soft">
            Today, ai18z agents answer in conversation. They do not browse the web, execute code
            or autonomously complete tasks. The download contains no model weights, and account
            conversation memory stays in hosted ai18z chat—it is not bundled with an export or
            shared across public visitors.
          </p>
          <p className="mt-5 text-xs leading-relaxed text-quiet">
            For OpenAI’s own product scope, see{" "}
            <a className="underline underline-offset-4" href="https://help.openai.com/en/articles/8554407-gpts-in-chatgpt" target="_blank" rel="noreferrer">
              GPTs in ChatGPT
            </a>{" "}
            and the{" "}
            <a className="underline underline-offset-4" href="https://developers.openai.com/api/docs/guides/agents/sdk" target="_blank" rel="noreferrer">
              Agents SDK guide
            </a>
            . Availability and capabilities can change.
          </p>
        </Reveal>
      ) : null}
      <Reveal className="mt-10 max-w-3xl border-l-2 border-signal pl-6">
        <p className="eyebrow">The short answer</p>
        <blockquote className="mt-4 text-base leading-relaxed text-soft">
          {AGENT_DIFFERENCE_ANSWER}
        </blockquote>
      </Reveal>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild variant="outline" data-magnetic>
          <Link to="/deploy">See the deployment options <ArrowUpRight /></Link>
        </Button>
        {detailed ? (
          <Button asChild variant="outline" data-magnetic>
            <Link to="/community">Explore the Community <ArrowUpRight /></Link>
          </Button>
        ) : (
          <Button asChild variant="link">
            <Link to="/about" hash="difference">Compare with ChatGPT <ArrowUpRight /></Link>
          </Button>
        )}
      </div>
    </section>
  );
}