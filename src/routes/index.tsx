import type { CSSProperties } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight,
  MessageSquare,
  PenLine,
  Lightbulb,
  Code2,
  Wand2,
} from "lucide-react";

import { FlowField } from "@/components/flow-field";
import { AgentDifference } from "@/components/agent-difference";
import { HomeDemo } from "@/components/home-demo";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Reveal } from "@/components/reveal";
import { Button } from "@/components/ui/button";

const DESCRIPTION =
  "Build your personal AI agent with ai18z: chat with memory, share it on your website, run your own copy, and remix versioned agents in the Community.";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "ai18z | Your Personal AI" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "ai18z | Your Personal AI" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const IDEAS = [
  {
    icon: PenLine,
    name: "Find the right words",
    text: "A first draft, a better email, or a fresh way to say what you mean.",
  },
  {
    icon: Lightbulb,
    name: "Think it through",
    text: "Explore an idea, untangle a question, or make a plan for what comes next.",
  },
  {
    icon: Code2,
    name: "Build something",
    text: "Work through code, understand a concept, or turn an idea into a starting point.",
  },
];

function Index() {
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
            <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />A little clarity.
            A new possibility.
          </p>
          <h1 className="display text-hero mt-6 max-w-5xl">
            <span className="rise-line">Your personal AI,</span>
            <span className="rise-line text-soft" style={{ "--i": 1 } as CSSProperties}>
              with ai18z.
            </span>
          </h1>
          <p
            className="text-lede arrive mt-8 max-w-xl text-soft"
            style={{ "--i": 2 } as CSSProperties}
          >
            Build an agent with its own character and knowledge. Chat with it here, put it on your
            website, or take a copy to your own server.
          </p>
          <div
            className="arrive mt-10 flex flex-wrap items-center gap-5"
            style={{ "--i": 3 } as CSSProperties}
          >
            <Button asChild size="lg" className="h-12" data-magnetic>
              <Link
                to="/builder"
                onClick={() =>
                  window.__lovableEvents?.track?.("project.build_agent_clicked", {
                    source: "home_hero",
                  })
                }
              >
                <Wand2 />
                Build your agent <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12" data-magnetic>
              <a href="#demo">
                <MessageSquare />
                Try the live demo
              </a>
            </Button>
            <span className="text-sm text-muted-foreground">Free to start.</span>
          </div>
        </section>

        <section
          id="demo"
          className="shell scroll-mt-8 border-t border-border py-14 lg:py-20"
          aria-labelledby="demo-title"
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <Reveal>
              <p className="eyebrow">Live demo</p>
              <h2 id="demo-title" className="display text-display-m mt-6">
                Ask it something.
              </h2>
              <p className="text-lede mt-6 max-w-md text-soft">
                One question, answered right here by ai18z. Your own agents answer the same way —
                in the character you give them.
              </p>
              <Button asChild variant="link" className="mt-4 h-auto p-0">
                <Link to="/about">
                  How ai18z works <ArrowUpRight />
                </Link>
              </Button>
            </Reveal>
            <Reveal order={1}>
              <HomeDemo />
            </Reveal>
          </div>
        </section>

        <AgentDifference />

        <section
          data-flow="memory"
          className="shell border-t border-border py-14 lg:py-20"
          aria-labelledby="possibilities"
        >
          <Reveal>
            <p className="eyebrow">Whatever’s on your mind</p>
            <h2 id="possibilities" className="display text-display-m mt-6 max-w-2xl">
              Make room for your next idea.
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {IDEAS.map((idea, index) => (
              <Reveal key={idea.name} order={index} className="border-t border-rule pt-6">
                <idea.icon className="size-6 text-signal" strokeWidth={1.5} />
                <h3 className="mt-5 text-xl font-medium">{idea.name}</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-soft">{idea.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="shell grid gap-8 py-14 lg:grid-cols-2 lg:py-20">
            <Reveal>
              <p className="eyebrow">Your conversations</p>
              <h2 className="display text-display-m mt-6">Pick up where you left off.</h2>
            </Reveal>
            <Reveal order={1} className="max-w-lg lg:pt-10">
              <p className="text-lede text-soft">
                Keep a separate conversation for each thought. Your chats stay with your account,
                ready when you come back — on any device.
              </p>
              <Button asChild variant="outline" className="mt-7" data-magnetic>
                <Link to="/chat">
                  Go to your chats <ArrowUpRight />
                </Link>
              </Button>
            </Reveal>
          </div>
        </section>
        <Reveal
          as="section"
          data-flow="tools"
          className="shell py-14 lg:py-20"
          aria-labelledby="builder"
        >
          <p className="eyebrow">Your own agent</p>
          <h2 id="builder" className="display text-display-m mt-6 max-w-2xl">
            Write its instructions. It takes it from there.
          </h2>
          <p className="text-lede mt-6 max-w-xl text-soft">
            Give an agent a name, tell it how to help you, and save it. It answers in your chats and
            remembers what you talked about before.
          </p>
          <Button asChild className="mt-7" data-magnetic>
            <Link
              to="/builder"
              onClick={() =>
                window.__lovableEvents?.track?.("project.build_agent_clicked", {
                  source: "home_builder_section",
                })
              }
            >
              <Wand2 />
              Build an agent <ArrowUpRight />
            </Link>
          </Button>
        </Reveal>
      </main>

      <SiteFooter />
    </div>
  );
}
