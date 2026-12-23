<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Application structure

- Keep the public personal-chat entry page on the index route and conversation UI in the authenticated chat routes; all entry actions lead to the existing account-backed chat.
- The hosted chat is the only signed-in AI feature: replies stream from `src/routes/api/chat.ts` → `src/lib/chat.server.ts` via the Lovable AI Gateway SDK, and the server (not the browser) loads history and saves both messages, so stored history is the single source of truth.
- Chat pages live under `src/routes/_authenticated/` with one URL per conversation (`/chat/$threadId`); the active conversation always comes from the route, never component state.
- Threads, messages and profiles are read and written from the browser client under owner-only row rules; server code acts as the caller with their token and never uses the admin client.
- Each account owns its agents (`agents` table: name, tone, response length, instructions); a conversation points at one through `chat_threads.agent_id`, and `buildInstructions` in `src/lib/chat-shared.ts` is the only place agent settings and memory become assistant instructions, so the server and tests share one rule.
- An account with no agent is sent to `/welcome` from the chat layout's `beforeLoad` (not its loader), because child loaders run in parallel and would otherwise create a conversation before setup.
- Conversation search text and filters live in the `/chat` layout's URL search params and are applied by the pure `filterThreads`; message text is matched by the `search_chat_threads` database function, which runs as the caller.
- Pass zod 4 schemas straight to `validateSearch` with `.default().catch()`; `@tanstack/zod-adapter` only types zod 3 and yields `{}` here.
- Avatars are files in the private `avatars` bucket under `<user id>/`; `profiles.avatar_url` holds either that path or a provider picture link, resolved to a signed link when shown (public buckets are blocked in this workspace).
- Auth state is handled by the single listener in `__root.tsx`; pages must not subscribe themselves.
- Define visual roles in global CSS semantic tokens; page styling must use those roles to preserve a consistent theme.
- Light theme tokens live on `:root` and dark ones on `.dark`; the header toggle flips the `dark` class on `<html>`, so new colors need both values.
- The page background is a client-only canvas (`flow-field.tsx`): seeded line bundles gathered into one knot, colored by `--flow-ink`, `--cobalt` and `--ember`; it leans with scroll, parts around the pointer, and regroups for the section marked `data-flow` (a name from `SHAPES`), so new looks are added as a shape, not a second canvas. Reduced motion draws one still frame.
- `resolveAgent` in `src/lib/chat-shared.ts` decides which agent answers a conversation (its own, else the account's first); the server and the chat header both call it so they never disagree, and the server saves the result on the conversation.
- Agent memory is not a table: before each reply the server reads the newest messages from the agent's other conversations and `buildMemory` turns them into instructions, so stored history stays the single source of truth.
- `/builder` is the full-page agent builder; it saves through the same `createAgent` as setup and agent settings, so there is one way an agent is stored.
- Motion is shared, not per page: every `Button` carries `btn-motion` (soft swell on hover, dip on press), `data-magnetic` opts a button into the mouse pull run by `Motion` in `__root.tsx`, scroll-in content is wrapped in `<Reveal>` (it owns its classes in React state so hydration never mismatches), and theme switches go through `toggleTheme`. All of it is skipped under reduced motion.
- Page changes use the router's `defaultViewTransition` with the warp keyframes in `styles.css`, only when the path changes (search-only updates would replay it per keystroke); `toggleTheme` sets `data-vt="theme"` on `<html>` so its circle plays instead of the warp.
- Voice input is dictation, not a call: `useDictation` records in the browser, `src/routes/api/transcribe.ts` → `src/lib/transcribe.server.ts` verifies the caller with the chat's `callerClient` and transcribes through the Gateway SDK, and `appendDictation` adds the words to the message box so the normal send path (and stored history) is unchanged. Recordings are never stored.

- Two AI calls have no caller: the homepage demo (`demo.server.ts`) and an agent's public link (`/a/$shareId` and its framed twin `/embed/$shareId`, one `SharedAgentChat` → `shared-agent.server.ts`, only for agents with `share_id` set). Both store no messages and must pass their `claim_…` limit first; only they use the admin client. Link visits and messages are counted per agent per day in `shared_agent_daily_stats` (written only by those server functions); owners read it through `agent_activity()`.
- Public pages share `SiteHeader`/`SiteFooter` (`site-chrome.tsx`).
- After sign-in, the gate, auth page and root listener pick the landing page via `src/lib/sign-in-destination.ts` (back to `/builder` if sent from it).
- `/sitemap.xml` derives from each route's `staticData.sitemap`.
- Tracking: inline `window.__lovableEvents?.track?.("project.…")` in handlers, registered in `.lovable/events.json`; no helper or table.
- What a tier includes lives in the `agent_tiers` row (sizes, `advanced`, `deep_thinking`) and is enforced by the `enforce_agent_rules` trigger; the UI only hides fields, and `advancedValues` never writes a setting the tier lacks, so a save with tiers still loading can't wipe them.
- Advanced settings reach the model only through `advancedRules` inside the three instruction builders in `chat-shared.ts`; deeper thinking is `reasoningEffort`, same model.
- `/wallet` is public: burn totals and latest burns come from the `burn_totals`/`recent_burns` database functions (no account ids) polled on an interval, balances from the public `getWalletBalance` server function; the burn itself is the shared `BurnCard`, shown only when signed in.
- Community gallery rules: `src/lib/AGENTS.md`.
