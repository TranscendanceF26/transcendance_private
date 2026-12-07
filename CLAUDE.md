# Stepzero — rules for everyone (people and AI agents)

Stepzero is our ft_transcendence project: a fitness and meal app that decides what you eat, how much, and what you lift, then adapts every night. Four people, in two phases: **three build the whole product, each alone on one pillar**; once it's finished, **the fourth turns it into a great Claude experience** (MCP Apps cards). Everyone works alone, on their own paths. This file is the contract that makes that possible. Read it fully before your first change.

- Product and coaching rules: `docs/product.md`
- The clickable prototype (the spec for every screen): `docs/prototype/index.html` and `docs/prototype/onboarding.html`. Open them in a browser.
- The seams between pillars (TypeScript interfaces): `docs/contracts.md`
- Your own brief: `docs/briefs/goal-1-plan.md`, `goal-2-crew.md`, `goal-3-platform.md` or `goal-4-claude.md`

## 1. Who owns what

| Pillar | Owner | Owns these paths |
|---|---|---|
| **plan** (Goal 1) | hugo | `packages/engine/`, `apps/api/src/plan/`, `apps/api/prisma/schema/plan.prisma`, `apps/web/src/features/plan/`, `apps/web/src/ui/` |
| **crew** (Goal 2) | teammate 2 | `apps/api/src/social/`, `apps/api/src/auth/`, `apps/api/prisma/schema/social.prisma`, `apps/web/src/features/social/` |
| **platform** (Goal 3) | teammate 3 | everything else: `infra/`, `docker-compose.yml`, `.github/`, root configs, `apps/mcp/` (except the cards, below), `apps/api/src/platform/`, `apps/api/src/main.ts`, `apps/api/prisma/schema/platform.prisma`, `apps/web/src/app/`, `apps/web/src/features/platform/`, `packages/contracts/` |
| **claude** (Goal 4, starts after the build) | teammate 4 | the MCP Apps cards: `apps/mcp/views/`, `apps/mcp/src/apps/`. Until Goal 4 starts, platform keeps them (the Today card is the example). |

**Never edit a file outside your paths.** If your task needs something from another pillar:
1. Use its interface from `docs/contracts.md` (it is already defined).
2. If it isn't built yet, write a stub on **your** side that returns the prototype's sample data, and swap it when theirs is merged.
3. If the interface itself must change, open a pull request that only changes `packages/contracts/` and `docs/contracts.md`, and wait for the affected owner's approval. This is the only thing that needs someone else.

Two allowed exceptions, each a one-line change marked with a comment naming your pillar:
- adding the back-relation field for your model on `User` in `social.prisma` (Prisma needs it on both sides), e.g. `workouts Workout[] // plan`;
- registering your routes or module in the app shell (`apps/web/src/app/routes.tsx`, `apps/api/src/app.module.ts`).

## 2. Stack (fixed, don't reopen it)

- Monorepo with **pnpm workspaces**, TypeScript `strict` everywhere, Node 22.
- `apps/web`: React + Vite + TypeScript + Tailwind, React Router, TanStack Query, Recharts, vite-plugin-pwa.
- `apps/api`: NestJS + Prisma + PostgreSQL 16. Prisma **multi-file schema** in `apps/api/prisma/schema/` (one file per pillar).
- `apps/mcp`: official TypeScript MCP SDK, streamable HTTP, calls the API with the user's token.
- `packages/engine`: the coaching rules, pure TypeScript, no database, no framework.
- `packages/contracts`: shared zod schemas and TypeScript interfaces (the seams).
- In-app coach chat: the **Claude API** (`@anthropic-ai/sdk`), server side only, key in `.env`. Everything else that needs judgement runs in the user's own Claude through our MCP server (`docs/product.md` §7b).
- Validation with **zod on both sides** (the same schemas from `packages/contracts`).
- Tests: Vitest (unit), Playwright (end to end). Mail in dev: Mailpit container.
- Everything starts with `docker compose up --build`, served over HTTPS by nginx.

## 2b. Run it

```bash
cp .env.example .env && docker compose up --build
```
Then open https://localhost:8443 (self-signed certificate: accept it once). Mails: http://localhost:8025.

Working on your machine with hot reload: `pnpm install`, `pnpm dev:db` (Postgres and Mailpit in Docker), in `.env` switch `DATABASE_URL` to the `localhost` line, then `pnpm --filter @stepzero/api db:deploy && pnpm --filter @stepzero/api db:seed`, and run `pnpm dev:api`, `pnpm dev:web` (http://localhost:5173), `pnpm dev:mcp`. Before a PR: `pnpm typecheck && pnpm test && pnpm build`.

## 3. Git and GitHub

- `main` is protected: no direct push, a pull request is required, and the `ci` check must pass. No approval is required for a PR that only touches your own paths.
- **Branch names**: `<pillar>/<short-topic>`, e.g. `plan/portion-engine`, `social/friend-requests`, `platform/docker-skeleton`, `claude/workout-card`.
- **One feature per branch**, small PRs (aim for under ~400 changed lines). Open the PR early as a draft if you like.
- **Commits**: Conventional Commits with your pillar as scope: `feat(plan): scale carbs to fill the remaining kcal`, `fix(social): reject duplicate friend requests`, `chore(platform): add mailpit`. Commit with **your own git identity** (your 42 login and email): the evaluation checks who did what.
- **Stay up to date**: `git fetch origin && git rebase origin/main` at least once a day and before opening a PR. Force-push only your own branch, with `--force-with-lease`.
- **Merge**: squash merge, by the author, when CI is green. If the PR touches another owner's path (contracts or one of the two exceptions), CODEOWNERS asks them for a review: wait for their approval.
- **Database migrations**: only in your own PR, for your own models. Never edit a migration that is already on `main`. If someone else's migration landed before yours, rebase, delete your migration folder and run `pnpm prisma migrate dev` again to regenerate it.
- **Never commit**: `.env` (only `.env.example`), secrets or keys, real user data, the coach's PDF.

## 4. Definition of done (every PR)

- [ ] Matches the prototype screen it implements (layout, words, states: empty, loading, error).
- [ ] Inputs validated in the front **and** the back (zod), with clear error messages.
- [ ] Unit tests for every rule or calculation; the logic is not only tested by hand.
- [ ] No warnings or errors in the browser console (latest Chrome).
- [ ] Works on phone (375 px) and desktop (1440 px), and with the keyboard only.
- [ ] Works from a clean `docker compose up --build`.
- [ ] Only your paths changed (or the two exceptions above).

## 5. Rules for AI agents working in this repo

- Before editing, check the file is in your human's pillar (section 1). If it isn't, stop and propose a stub or a contract change instead.
- Never change `packages/contracts/`, `docker-compose.yml`, CI or another pillar's code without your human asking explicitly.
- Follow the prototype for words and layout; follow `docs/product.md` for every number (calories, grams, sets, reps). The engine owns the numbers: an LLM never overrides them.
- Keep secrets out of code and logs. Health data (weight, calories) is never shown to friends.
- Work on a branch named as in section 3, commit with Conventional Commits, and open a pull request; never push to `main`.
