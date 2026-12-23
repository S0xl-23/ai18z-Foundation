# ai18z

The intelligence layer for your own agents ✦ — **https://ai18z.com**

Build an AI agent, chat with it, share it by link, embed it on your website, or download it and run it on your own server.

## Features

- **Personal chat** — saved conversations, search, summaries, action lists, voice dictation.
- **Your own agents** — name, tone, instructions, knowledge, opening message, memory of earlier chats.
- **Share anywhere** — public link, embeddable chat box, downloadable agent with its own small server and API.
- **Community gallery** — publish, discover, like, try and fork agents, with versions and creator profiles.
- **Tiers** — Basic, Pro and Max unlock bigger knowledge, more messages and advanced settings.
- **Solana burn-to-credit** — burn 3,500,000 tokens for 50 credits on the Wallet page.
  Token: `eKJLLykfh1ZMAA9NuqLAiyhYH2ki5npWLXro2tYd18z`

## Quick start

Requires [Bun](https://bun.sh) (or Node.js 20+).

```sh
git clone https://github.com/S0xl-23/ai18z-Foundation.git
cd ai18z-Foundation
cp .env.example .env   # fill in your values
bun install
bun run dev            # http://localhost:8080
```

Other commands: `bun run build`, `bun run test`, `bun run lint`.

## Backend

The app stores accounts, agents and conversations in a Supabase-compatible backend.
Apply the SQL files in `drizzle/migrations/` in order to create the tables and rules,
then put the backend address and keys in `.env`. AI replies go through the Lovable AI Gateway.

## Run an agent yourself

Every agent can be downloaded from its settings page as a small package
(character file, zero-dependency Node server, Dockerfile). Example call:

```sh
curl -X POST http://localhost:8787/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hello"}]}'
```

See `/deploy` on the site for the full guide.

## Project layout

- `src/routes` — pages and API endpoints
- `src/components` — interface
- `src/lib` — agent, chat, community and credit logic
- `src/test` — tests
- `drizzle/migrations` — database setup

## Roadmap

See [roadmap.md](roadmap.md) for what works now and what is planned.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
