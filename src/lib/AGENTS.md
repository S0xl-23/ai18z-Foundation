# src/lib notes

## Community gallery

- Community gallery: a published agent is a `community_agents` row plus one `agent_versions` snapshot per version; the snapshot, never the live `agents` row, is what visitors read, preview and fork, so later edits stay private until a new version is published.
- Visitors read the gallery only through the `community_list`, `community_agent` and `creator_profile` database functions, which return a creator's username and never an account id (burn memos tie account ids to wallets). Publishing, forking and likes go through `publish_agent`, `fork_community_agent` and `set_agent_like`, which recount likes and forks from their rows; the tables give owners only narrow column updates.
- The gallery's preview chat (`/api/public/community-preview` → `community.server.ts`) is the third AI call with no caller: same rules as the other two, with its own `claim_community_preview` limit, and replies stream through the shared `streamAgentReply`.
- Community rules shared by pages, server and tests live in `community-shared.ts`; public pages use `CommunityShell`, and the two signed-in ones sit under `_authenticated/` at `/community/mine` and `/community/forks`.
