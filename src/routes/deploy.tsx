import type { CSSProperties } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Wand2 } from "lucide-react";

import { CodeBlock } from "@/components/code-block";
import { FlowField } from "@/components/flow-field";
import { Reveal } from "@/components/reveal";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import {
  EXPORT_CURL,
  EXPORT_DOCKER,
  EXPORT_ENV_EXAMPLE,
  EXPORT_PORT,
  EXPORT_SETUP,
} from "@/lib/agent-export";
import {
  DEPLOY_CURL,
  DEPLOY_ENDPOINT,
  DEPLOY_FOLLOW_UP_BODY,
  DEPLOY_NODE,
  DEPLOY_STREAM,
} from "@/lib/deploy-example";
import {
  MAX_SHARED_MESSAGE,
  SHARED_HISTORY,
  SHARED_PER_AGENT,
  SHARED_PER_VISITOR,
} from "@/lib/shared-agent-shared";

const TITLE = "Deploy your ai18z agent: link, chat box, API or your own server";
const DESCRIPTION =
  "Four ways to take an ai18z agent off ai18z: a public link, a chat box for your site, an API your server calls, or a download you run on your own server with your own model.";

export const Route = createFileRoute("/deploy")({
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
  }),
  component: DeployPage,
});

const WAYS = [
  {
    mark: "01",
    name: "Public link",
    text: "A page on ai18z anyone can open and chat with. Nothing to set up beyond one switch.",
  },
  {
    mark: "02",
    name: "Chat box",
    text: "One line of code pasted into your site shows the same chat there, inside a frame.",
  },
  {
    mark: "03",
    name: "Your own server",
    text: "Your server sends the visitor’s message and gets the answer back as text. The page, the design and the visitors are entirely yours.",
  },
  {
    mark: "04",
    name: "Your own copy",
    text: "Download the agent and run it yourself. Nothing passes through ai18z, and the model it thinks with is the one you choose.",
  },
];

const SPLIT = [
  {
    name: "On your server",
    text: "Your pages, your design, your visitors and the conversation so far. You decide what is kept and what is shown.",
  },
  {
    name: "On ai18z",
    text: "The agent’s character and the thinking. Its instructions never leave ai18z, and nothing your visitors write is saved here.",
  },
];

const ERRORS = [
  ["400", `The messages are missing, don’t end with the visitor’s message, or one is longer than ${MAX_SHARED_MESSAGE.toLocaleString("en")} characters.`],
  ["404", "No agent has this code. The link may have been turned off."],
  ["429", "Today’s messages are used up. Try again tomorrow."],
  ["502 / 503", "The agent couldn’t answer this time. Wait a moment and send it again."],
] as const;

function Step({
  number,
  name,
  children,
}: {
  number: number;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Reveal className="grid gap-3 border-t border-rule py-6 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-6">
        <p className="eyebrow text-signal">Step {number}</p>
        <div className="min-w-0 max-w-3xl">
          <h3 className="text-xl font-medium">{name}</h3>
          <div className="mt-3 text-sm leading-relaxed text-soft">{children}</div>
        </div>
      </Reveal>
    </li>
  );
}

function DeployPage() {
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
            Deploy
          </p>
          <h1 className="display text-hero mt-6 max-w-5xl">
            <span className="rise-line">Your server.</span>
            <span className="rise-line text-soft" style={{ "--i": 1 } as CSSProperties}>
              Your agent’s answers.
            </span>
          </h1>
          <p
            className="text-lede arrive mt-8 max-w-xl text-soft"
            style={{ "--i": 2 } as CSSProperties}
          >
            The public link is only the first step. Once it is on, your own server can send your
            agent a message and get its answer back, so the agent lives inside your site or app
            instead of on ai18z.
          </p>
          <div
            className="arrive mt-10 flex flex-wrap items-center gap-4"
            style={{ "--i": 3 } as CSSProperties}
          >
            <Button asChild size="lg" className="h-12" data-magnetic>
              <Link to="/agents">
                Open your agents <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12" data-magnetic>
              <Link to="/about">How agents work</Link>
            </Button>
          </div>
        </section>

        <section className="shell border-t border-border py-14 lg:py-20" aria-labelledby="ways">
          <Reveal>
            <p className="eyebrow">Four ways out</p>
            <h2 id="ways" className="display text-display-m mt-6 max-w-2xl">
              From one switch to your own stack.
            </h2>
          </Reveal>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {WAYS.map((way, index) => (
              <li key={way.name}>
                <Reveal order={index} className="border-t border-rule pt-6">
                  <p className="eyebrow text-signal">{way.mark}</p>
                  <h3 className="mt-4 text-xl font-medium">{way.name}</h3>
                  <p className="mt-3 max-w-sm text-sm leading-relaxed text-soft">{way.text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
          <div className="mt-12 grid gap-5 sm:grid-cols-2">
            {SPLIT.map((item, index) => (
              <Reveal
                key={item.name}
                order={index}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <h3 className="text-base font-medium">{item.name}</h3>
                <p className="mt-3 text-sm leading-relaxed text-soft">{item.text}</p>
              </Reveal>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-quiet">
            That split holds for the first three ways. The fourth,{" "}
            <a href="#self-host" className="underline underline-offset-4 hover:text-foreground">
              your own copy
            </a>
            , moves everything to your side.
          </p>
        </section>

        <section className="border-y border-border bg-card" aria-labelledby="steps">
          <div className="shell py-14 lg:py-20">
            <Reveal>
              <p className="eyebrow">The hosted API</p>
              <h2 id="steps" className="display text-display-m mt-6 max-w-2xl">
                Connect your server in five steps.
              </h2>
            </Reveal>
            <ol className="mt-10 grid gap-0">
              <Step number={1} name="Turn on the public link">
                <p>
                  Open your agent’s settings and turn on its public link under “Use it outside
                  ai18z”. Until it is on, the agent answers nobody but you.
                </p>
              </Step>
              <Step number={2} name="Copy the agent’s code">
                <p>
                  The link ends in a long code, the part after <code className="font-mono">/a/</code>.
                  That code is how your server names the agent. Keep it on your server: anyone who
                  has it can use up the agent’s daily messages. If it gets out, turn the link off
                  and on again for a new one.
                </p>
              </Step>
              <Step number={3} name="Send a message">
                <p>
                  Send a POST request to <code className="font-mono break-all">{DEPLOY_ENDPOINT}</code>{" "}
                  with the code and the visitor’s message. The answer comes back as plain text.
                  No key or sign-in is needed.
                </p>
                <CodeBlock label="Try it from a terminal" code={DEPLOY_CURL} />
                <CodeBlock label="From a Node server" code={DEPLOY_NODE} />
              </Step>
              <Step number={4} name="Keep the conversation going">
                <p>
                  ai18z doesn’t store these conversations, so your server sends the earlier
                  messages along each time, oldest first, ending with the visitor’s new one. The
                  last {SHARED_HISTORY} are used; a visitor’s message can be up to{" "}
                  {MAX_SHARED_MESSAGE.toLocaleString("en")} characters.
                </p>
                <CodeBlock label="Request body with history" code={DEPLOY_FOLLOW_UP_BODY} />
              </Step>
              <Step number={5} name="Show the answer as it is written">
                <p>
                  The reply arrives piece by piece. Waiting for the whole text works; reading it as
                  it comes lets your visitor watch the answer appear.
                </p>
                <CodeBlock label="Read the answer as it arrives" code={DEPLOY_STREAM} />
              </Step>
            </ol>
          </div>
        </section>

        <section
          id="self-host"
          className="shell scroll-mt-8 py-14 lg:py-20"
          aria-labelledby="self-host-title"
        >
          <Reveal>
            <p className="eyebrow">Your own copy</p>
            <h2 id="self-host-title" className="display text-display-m mt-6 max-w-2xl">
              Download it and run it yourself.
            </h2>
            <p className="text-lede mt-6 max-w-2xl text-soft">
              The download is your agent’s character and a small server that speaks the same API.
              It has no daily limits and never contacts ai18z. One thing is not inside it: the
              language model. You connect a model provider of your choice, or a model running on
              your own machine.
            </p>
          </Reveal>
          <ol className="mt-10 grid gap-0">
            <Step number={1} name="Download the agent">
              <p>
                Open your agent’s settings and press “Download agent” under “Run it on your own
                server”. You get a folder with <code className="font-mono">agent.json</code> (its
                character), <code className="font-mono">server.mjs</code> (the server),{" "}
                <code className="font-mono">.env.example</code>, a{" "}
                <code className="font-mono">Dockerfile</code> and a README. The public link does
                not need to be on.
              </p>
            </Step>
            <Step number={2} name="Choose the model it thinks with">
              <p>
                Copy <code className="font-mono">.env.example</code> to{" "}
                <code className="font-mono">.env</code> and fill in three lines: where your model
                is, the key for it, and which model to use. Any service that speaks the OpenAI
                chat format works.
              </p>
              <CodeBlock label=".env.example" code={EXPORT_ENV_EXAMPLE} />
            </Step>
            <Step number={3} name="Start it">
              <p>
                You need Node 18 or newer and nothing else; there are no packages to install. Then
                open <code className="font-mono">http://localhost:{EXPORT_PORT}</code> for its chat
                page.
              </p>
              <CodeBlock label="Start the agent" code={EXPORT_SETUP} />
              <CodeBlock label="Or with Docker" code={EXPORT_DOCKER} />
            </Step>
            <Step number={4} name="Call its API">
              <p>
                <code className="font-mono">POST /chat</code> takes the same messages as the
                hosted API above, without the agent code, and streams the answer back as plain
                text. <code className="font-mono">GET /health</code> tells you it is up.
              </p>
              <CodeBlock label="Ask your own copy" code={EXPORT_CURL} />
            </Step>
            <Step number={5} name="Put it on the internet safely">
              <p>
                Set <code className="font-mono">ACCESS_TOKEN</code> so only your own code can call
                it, since every message uses your model allowance, and run it behind HTTPS. Your
                copy is separate from the agent on ai18z: after editing the agent there, download
                it again, or edit <code className="font-mono">agent.json</code> directly.
              </p>
            </Step>
          </ol>
        </section>

        <section className="shell border-t border-border py-14 lg:py-20" aria-labelledby="limits">
          <Reveal>
            <p className="eyebrow">Good to know</p>
            <h2 id="limits" className="display text-display-m mt-6 max-w-2xl">
              Limits and what can go wrong.
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-10 lg:grid-cols-2">
            <Reveal className="border-t border-rule pt-6">
              <h3 className="text-xl font-medium">Daily limits on ai18z</h3>
              <ul className="mt-4 grid gap-3 text-sm leading-relaxed text-soft">
                <li>
                  An agent answers up to {SHARED_PER_AGENT} messages a day outside ai18z, across
                  the link, the chat box and your server together.
                </li>
                <li>
                  Each visitor gets {SHARED_PER_VISITOR} a day. Visitors are told apart by where a
                  request comes from, so everything sent from one server counts as one visitor:{" "}
                  {SHARED_PER_VISITOR} messages a day in total.
                </li>
                <li>
                  Expecting more than that? Use the chat box, where each visitor is counted on
                  their own.
                </li>
                <li>
                  Call it from your server, not from a page on another site: browsers block those
                  requests.
                </li>
                <li>Your own copy has none of these limits; your model provider sets its own.</li>
              </ul>
            </Reveal>
            <Reveal order={1} className="border-t border-rule pt-6">
              <h3 className="text-xl font-medium">When a request fails</h3>
              <p className="mt-4 text-sm leading-relaxed text-soft">
                The response text is a short sentence you can show your visitor as it is.
              </p>
              <dl className="mt-4 grid gap-3 text-sm leading-relaxed">
                {ERRORS.map(([code, text]) => (
                  <div key={code} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3">
                    <dt className="font-mono text-signal">{code}</dt>
                    <dd className="text-soft">{text}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </section>

        <Reveal
          as="section"
          data-flow="tools"
          className="shell border-t border-border py-14 lg:py-20"
        >
          <p className="eyebrow">Start here</p>
          <h2 className="display text-display-m mt-6 max-w-2xl">No agent yet? Build one first.</h2>
          <p className="text-lede mt-6 max-w-xl text-soft">
            Write its instructions, tick “Make it usable outside ai18z”, and you get its link and
            code straight away.
          </p>
          <Button asChild className="mt-7" data-magnetic>
            <Link to="/builder">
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
