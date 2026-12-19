# Goal 3 — The platform and Claude (owner: adam)

## Paste this to your Claude (or agent) to start

> You are helping me build the **platform** pillar of Stepzero, a ft_transcendence project. Read `CLAUDE.md`, `docs/product.md` (especially §7 and §7b), `docs/contracts.md` and this brief (`docs/briefs/goal-3-platform.md`) before doing anything. Only edit the paths my pillar owns (CLAUDE.md, section 1). The prototype in `docs/prototype/` is the spec for the app shell, the "Use with Claude" page, Privacy Policy and Terms. Work on a branch named `platform/<topic>`, commit with Conventional Commits (`feat(platform): …`), and open a pull request; never push to `main`. Start with the next unchecked task in the backlog below and tell me your plan before writing code.

## Mission

Everything runs with one command, safely, and the user can run their whole week from Claude. The platform pillar is **the ground the app stands on and the door to Claude**: the repo, Docker, HTTPS, CI, the database setup, the public API, the MCP server and GDPR.

**Done when**: `docker compose up --build` on a clean machine starts everything over HTTPS with no console errors; a user connects Stepzero in Claude, asks "what's my workout today?", plans next week and gets a shopping list; they can export or delete all their data.

**Your team role is Project Manager** (`docs/product.md`, §11): you follow progress, deadlines and blockers across the pillars. You also keep the board (what's done, what's next, per goal) and the contributions table for the final README.

## Modules you deliver (6 points)

| Module | Points | Where |
|---|---|---|
| Public API | Major, 2 | `/api/v1`: API keys, rate limiting, OpenAPI docs, at least 5 endpoints |
| Module of choice: MCP server | Major, 2 | Claude connector (justify it in the README) |
| ORM | Minor, 1 | Prisma, multi-file schema, migrations, seed |
| GDPR | Minor, 1 | data export, deletion with confirmation, emails, Privacy Policy and Terms |

You also own the mandatory part's infrastructure: Docker, HTTPS, `.env.example`, no console errors (checked in CI), and the final README.

## You own

Everything not owned by plan, crew or claude (the cards, once Goal 4 starts): `infra/`, `docker-compose.yml`, `.github/`, root configs, `apps/mcp/`, `apps/api/src/platform/`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/prisma/schema/platform.prisma`, `apps/web/src/app/`, `apps/web/src/features/platform/`, `packages/contracts/`.

## You provide to the others

- **The skeleton**: already on `main` (Hugo set it up so nobody waits). Keep it working: it's what the others build on.
- `packages/contracts/`: the interfaces from `docs/contracts.md`, as code.
- The dev `AuthGuard` (seeded dev user from `DEV_USER_ID`) until crew replaces it.
- The app shell: header with the torn-0 logo, tabs, footer, routes registry, `useCurrentUser()`.
- The "Your data" `SettingsSection` (export, delete).

## You use (stub until merged)

- `EnginePort` from plan: merged. Inject `ENGINE_PORT` (bound to `PlanEngine`); the dev user is seeded with a full plan.
- Each pillar's `UserDataProvider`: export and delete whatever providers are registered.

## Backlog (in order)

- [x] **Skeleton** (done by Hugo, on `main`): pnpm workspaces, Prisma multi-file schema with the first migration, `docker-compose.yml` (nginx TLS, api, mcp, postgres, mailpit), `.env.example`, seeded dev user and dev guard, app shell with placeholder pages, `CODEOWNERS`, PR template, a first CI (`.github/workflows/ci.yml`).
- [x] **CI** (`.github/workflows/ci.yml`, check named `ci`): ESLint (`pnpm lint`, root `eslint.config.mjs`: typescript-eslint recommended and the React hooks rules; the findings already in plan, crew and claude paths are warnings until their owners fix them), typecheck, tests, build, migrations and drift, API smoke; the `compose` job runs `docker compose up --build` over HTTPS and the Playwright check of every page for console warnings and errors.
- [x] **Contracts as code**: in `packages/contracts/src/` (interfaces, zod schemas, `ENGINE_PORT`, `USER_DATA_PROVIDERS`, `ACTIVITY_CREATED`). Keep them in sync with `docs/contracts.md`.
- [x] **Public API** `/api/v1`: API keys (stored hashed, created and revoked in Settings), rate limiting per key, OpenAPI docs at `/api/docs`, endpoints: today's plan, week meal plan, log steps, log weight, progress, shopping list.
- [ ] **MCP server** (done: OAuth 2.1 sign-in with PKCE and dynamic client registration, every tool acting as the signed-in user, proved end to end in CI with the official MCP SDK client; Claude Code itself, added with `claude mcp add` at a `try-with-claude` address, finds the sign-in on its own (discovery, registration, PKCE) and opens Stepzero's sign-in page; left: a person signing in from Claude Code and from the Claude app, and the Carrefour flow) (`apps/mcp`, started: streamable HTTP at `/mcp`; `get_today_plan` is already an MCP App, the Today card, see `docs/mcp-apps.md`): sign-in with OAuth following the MCP authorization spec (OAuth 2.1 with PKCE and dynamic client registration), reusing the web login; the tools in `docs/product.md` §7, each calling the API with the user's token; test from the Claude app (custom connector) and Claude Code (`claude mcp add --transport http stepzero <url>`), including the Carrefour flow. Tools answer in text; the Today card is the only card you build (it's the example). The full card experience is Goal 4, after the build (`docs/mcp-apps.md`).
- [x] **"Use with Claude" page** from the prototype: connector address, steps per client.
- [x] **GDPR**: export (aggregate every `UserDataProvider` into one JSON download, plus a confirmation email), deletion (type DELETE, confirmation email, everything erased), Privacy Policy and Terms pages with the prototype's text, linked in the footer.
- [x] **README** (at the end): what the subject asks (team roles, modules and points, contributions per person, how to run).

## Watch out

- Each user connects **their own** Claude account; never put a shared Claude subscription behind the backend.
- API keys and OAuth tokens: store hashes, never log them.
- `.env` is never committed; every variable is in `.env.example` with a safe dummy value.
- Health data is a special category: the deletion must really delete, backups included in the policy text.
