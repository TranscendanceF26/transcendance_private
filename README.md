*This activity has been created as part of the 42 curriculum by hesposit, nedah-ta, ajlidi, maflamen.*

# Stepzero

ft_transcendence project: a fitness and meal app that decides what you eat, how much, and what you lift, then adapts every night.

## Description

People who work a lot eat the same things or fast food, train without a plan, and stop when they travel or lose their gym; daily targets are missed and nobody adjusts the plan. **Stepzero removes every decision**: coaching rules decide what to eat, how much, what to buy, what to lift and whether to add weight, and recalculate it every night from the user's data and feedback (`docs/product.md`, §1 to §6).

Key features:

- **Onboarding**: 17 questions, then the user's targets, phase journey, training week, first week of dinners and basket against their budget.
- **My data**: steps, morning weight and calories against targets, the phase journey (Pre-prep → Fat loss → Reverse diet → Step Zero → Lean bulk → Reset), charts, the engine's decisions with their reasons, CSV export.
- **My meals**: one box per meal, every ingredient weighed to the gram for the day's calories, recipe cards, a weekly basket with shared ingredients under the user's budget.
- **My trainings**: gym and no-excuse (home, zero equipment) sessions, logged set by set, with rest timer, demo clips and automatic progression; a stretch room.
- **My friends**: groups with a feed of posts and automatic activity, cheers, comments, nudges, a Today board and a week ranking by adherence (never weight or calories).
- **Ask the coach**: a chat on every workout and recipe; each message becomes context for the next plan.
- **Stepzero in Claude**: an MCP server with eight interactive cards (MCP Apps), so the user can run their week from their own Claude, including the Carrefour shopping run.
- **Live updates**: a WebSocket pushes friends' presence, posts, comments, cheers and notifications to every open tab, with a notification bell and web push.
- **Public API, GDPR, PWA**: API keys for the user's own scripts, data export and account deletion, installable app readable offline.

The engine owns every number: Claude and the coach chat can only propose, and the engine validates (`docs/product.md`, §7b).

## Instructions

### Prerequisites

- Docker with Compose (`docker compose`). That is all the single command needs.
- For development with hot reload: Node 22 (`.nvmrc`; `package.json` asks for `>=22.12`) and pnpm 10.28.0 (`packageManager` in `package.json`, for example through `corepack enable`).

### Run it

```bash
cp .env.example .env && docker compose up --build
```

Open https://localhost:8443 (self-signed certificate: accept it once). HTTP on port 8080 redirects to HTTPS. Mails sent in dev: http://localhost:8025 (Mailpit). The stack is nginx (TLS) in front of the web app, the API (`/api`) and the MCP server (`/mcp`), with PostgreSQL 16 and Mailpit; the API applies the migrations and the seed when it starts.

`.env.example` lists every variable with a safe dummy value. You start signed out: sign up, then onboarding. `DEV_AUTH=true` turns on a demo mode where anyone without a session is the seeded user (CI uses it to open every page); it stays off otherwise. The in-app coach chat calls the Claude API with `ANTHROPIC_API_KEY`, server side only (`docs/product.md`, §7b).

### Develop with hot reload

`pnpm install`, `pnpm dev:db` (Postgres and Mailpit in Docker), in `.env` switch `DATABASE_URL` to the `localhost` line, then `pnpm --filter @stepzero/api db:deploy && pnpm --filter @stepzero/api db:seed`, and run `pnpm dev:api`, `pnpm dev:web` (http://localhost:5173), `pnpm dev:mcp`. Before a pull request: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. Database tests: `pnpm --filter @stepzero/api test:db`.

### Use Stepzero in Claude

- Claude Code on this computer: `claude mcp add --transport http stepzero https://localhost:8443/mcp`, then `/mcp` to sign in. The stack's certificate is self-signed: trust it with `docker compose cp nginx:/etc/nginx/certs/cert.pem stepzero.pem` and start Claude Code with `NODE_EXTRA_CA_CERTS=stepzero.pem claude`.
- The Claude app connects from the internet, so it needs Stepzero at a public https address: the `try-with-claude` workflow (Actions, Run workflow) starts the stack on a GitHub runner behind a temporary public address (a Cloudflare quick tunnel, or localhost.run when Cloudflare refuses), demo mode off, for 5 minutes to 5 hours, and gives the connector address in its summary.
- The app's "Use with Claude" page (`/claude`) gives the connector address and the steps for the Claude app, Claude Code and other clients.

### Start here

- `CLAUDE.md`: the rules for everyone and every AI agent (who owns what, stack, Git, definition of done).
- `docs/briefs/`: one brief per person, each with a prompt to paste into Claude.
- `docs/contracts.md`: the seams between the pillars.
- `docs/product.md`: the product and the coaching rules.
- `docs/prototype/index.html`: the clickable prototype, the spec for every screen (download it and open it in a browser).

## Resources

### References

- Model Context Protocol: the [authorization spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) (OAuth 2.1 with PKCE), [tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), and MCP Apps ([SEP-1865](https://modelcontextprotocol.io/seps/1865-mcp-apps-interactive-user-interfaces-for-mcp), [the ext-apps specification](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx), [build guide](https://modelcontextprotocol.io/extensions/apps/build)).
- OAuth: RFC 7591 (dynamic client registration), RFC 7636 (PKCE), RFC 8414 (authorization server metadata), RFC 8252 (native apps), RFC 9728 (protected resource metadata), all cited in the OAuth code.
- Claude: [custom connectors with remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), [interactive connectors](https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude), [MCP in Claude Code](https://code.claude.com/docs/en/mcp), [MCP Apps for Claude connectors](https://claude.com/docs/connectors/building/mcp-apps/getting-started.md).
- Carrefour's MCP connector: [workflow](https://docs.mcp.carrefour.fr/mcp/doc/workflow) and [tools](https://docs.mcp.carrefour.fr/mcp/doc/tools).
- [Open Food Facts](https://world.openfoodfacts.org): the nutrition of shop products, read by EAN.
- The coaching rules come from a coach's paid program, used with the coach's permission (`docs/product.md`, §3 and §12); the starting calories use the Mifflin-St Jeor equation.

### How AI was used

- **To build the project.** Each brief in `docs/briefs/` starts with a prompt to paste into Claude, and `CLAUDE.md` holds the rules every AI agent follows in this repo (stay in your pillar's paths, follow the prototype and `docs/product.md` for every number, keep secrets out). The commit messages record it: on `main` at `c6fb366`, 79 of Hugo's 79 commits, 12 of Nael's 15, 4 of Adam's 28 and none of Maxime's 9 credit Claude (a `Co-authored-by: Claude` or `Claude-Session` line, naming Claude Opus 5.5, Claude Sonnet 5.5 or Claude Fable 5.2); some pull request descriptions credit it too. The first commit on `main`, the project skeleton with the team rules and product docs (`e52c5d1`), is authored by Claude. A person opened and merged every pull request, after CI passed.
  - **Hugo (plan):** the engine, the plan screens, Quest Mode, the coach chat and his cards were written with Claude Code agents from the plan brief, the prototype and `docs/product.md`; Hugo set the rules, the numbers and the look, checked each screen and decided what merged. Every engine rule has unit tests, so a model can't change a number without a test failing.
  - **Nael (crew):** accounts, friends, groups, notifications and the WebSockets were written with Claude Code (Claude Opus 5.5 and Sonnet 5.5 in the commits), from the crew brief and `docs/contracts.md`.
  - **ajlidi (platform):** the CI, the public API, GDPR and the MCP server with its OAuth sign-in were written with Claude Code agents working from the platform brief and `CLAUDE.md`. Each change was checked by its pull request's CI before merging: typecheck, unit tests, migrations, a clean `docker compose up --build` over HTTPS with the browser console check, and the official MCP SDK client signing in end to end.
  - **Maxime (claude):** his card commits carry no AI credit line; the cards run inside Claude, which is where he tested them.
- **For media.** Recipe photos are AI-generated, one per dish, and reviewed by a teammate (`docs/product.md` §2b, the `RecipeMedia` table); the prototype's were made with fal.ai FLUX 1.1 Pro Ultra. Some exercise clips were AI-generated (#20, #24), then replaced by real public footage where it exists (#62, #64; Credits below).
- **In the product.** Judgement (planning next week's meals, the weekly review, the Carrefour shop) runs in the user's own Claude, on their own subscription, through our MCP server. The only model our backend calls is the Claude API, for the in-app coach chat (default `claude-haiku-5-5`, per-user rate limit, prompt caching). Claude proposes, the engine decides: every number is checked before it is saved (`docs/product.md`, §7 and §7b).

### Credits

Exercise clips (`apps/web/public/video/`, details in `apps/web/public/video/CREDITS.md`):

- 13 clips are U.S. Marine Corps ([DVIDS](https://www.dvidshub.net)) and U.S. Army (H2F) exercise demos: works of the U.S. government, public domain. The appearance of U.S. Department of Defense (DoD) visual information does not imply or constitute DoD endorsement.
- `dumbbell-lateral-raise`, `hammer-curl`, `hip-thrust`, `leg-press-feet-low`, `lying-leg-curl`, `triceps-pushdown`, `neutral-lat-pulldown`, `cable-row`, `neutral-grip-pull-up`, `single-leg-calf-raise`, `seated-leg-curl`, `standing-calf-raise`, `seated-calf-raise`, `cable-lateral-raise`, `overhead-triceps-extension`, `chest-supported-row`, `reverse-fly`, `pec-deck`, `hack-squat`, `dumbbell-bench-press` and `decline-chest-press-machine`: real footage from the [wger exercise database](https://wger.de), author "Goulart", licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Cropped to 9 s, resized to 960x540, audio removed.
- `leg-extension`: exercise video by [Your Move](https://ymove.app/exercise-api), a free clip used under their terms (credit line required).
- The other clips come from our prototype or are still AI-generated.

## Team information

Roles and goals from `docs/product.md` §11 and the briefs. Each person owns a pillar end to end: screens, backend module, tables, tests.

| Member | 42 login | GitHub | Role | Pillar | Responsibilities |
|---|---|---|---|---|---|
| Hugo | hesposit | `hugo-esposito-farese` | Product Owner + Developer | plan (Goal 1) | The plan: onboarding, the engine (targets, grams, progression, steps, nightly loop), My trainings, My meals, My data, the in-app coach chat, the `ui/` components |
| Nael | nedah-ta | `NaelEdah-Tally` | Tech Lead + Developer | crew (Goal 2) | The crew: accounts, settings, friends, groups and feed, notifications, real-time updates over WebSockets. Guards the stack and the API conventions, reviews every change to the contracts |
| Adam | ajlidi | `adamlepelletier923-gif` | Project Manager + Developer | platform (Goal 3) | The platform and Claude: Docker, nginx, CI, the Prisma setup, the public API, the MCP server, GDPR. As project manager: tracks each pillar's backlog and the deadlines, unblocks a pillar when it waits on another (stubs, contract changes), keeps the team in touch on Discord, keeps the board and the contributions table of this README |
| Maxime | maflamen | `maxime2542` | Developer (Claude experience, joined after the build) | claude (Goal 4) | Every important screen as an MCP Apps card inside Claude (`docs/mcp-apps.md`): the Progress, Weekly review and Week plan cards, the Carrefour flow, fixes to the cards, the demo at the evaluation |

## Project management

- **Work split.** Four pillars, one owner each (`CLAUDE.md` §1): three people build the product, each alone on their pillar; the fourth turns it into a Claude experience once it is built. Each owner has a brief (`docs/briefs/`) with a mission, the modules they deliver and an ordered backlog. Nobody edits another pillar's files: the seams are TypeScript interfaces and zod schemas in `docs/contracts.md` and `packages/contracts/`, with stubs on your own side until the other pillar merges (`docs/product.md` §11), so nobody waits on anyone to write code.
- **Tracking.** Adam, as project manager, follows progress, deadlines and blockers. Progress is the checkbox backlog in each brief (`docs/briefs/goal-1-plan.md` to `goal-4-claude.md`); the shared plan is a Claude artifact linked from `docs/product.md` §11.
- **GitHub.** `main` is protected: a pull request and a green `ci` check are required. Branches are named `<pillar>/<topic>`, commits follow Conventional Commits with the pillar as scope, pull requests use the template in `.github/` (definition of done), are squash-merged by their author, and `CODEOWNERS` asks an owner to review any change to their paths or to the contracts.
- **What CI proves on every pull request** (`.github/workflows/ci.yml`): ESLint, typecheck, unit tests, the build, migrations against Postgres, the API with the public API and its rate limit; then, from a clean checkout, `docker compose up --build` and, over HTTPS through nginx: every service answers, HTTP redirects to HTTPS, the official MCP SDK client signs a new person in through OAuth (discovery, dynamic registration, PKCE, consent) and, as them, reads today's plan, plans next week's meals with shop products and gets the shopping list, a GDPR export and deletion arrive as two emails in Mailpit, and Chromium opens every page with no console warning or error.
- **Communication.** Discord for day-to-day discussion and review requests; GitHub pull requests and reviews for every change.

## Technical stack

The stack is fixed in `CLAUDE.md` §2; versions from the `package.json` files.

| Part | Technologies | Why (from the repo's docs) |
|---|---|---|
| Monorepo | pnpm workspaces, TypeScript 6 `strict` everywhere, Node 22 | one repo, each pillar in its own folders; shared types across front, back and MCP |
| Frontend (`apps/web`) | React 19, Vite 8, Tailwind CSS 4, React Router, TanStack Query 5, three.js, vite-plugin-pwa with Workbox | mobile first, because the app is used in the kitchen and at the gym; the PWA keeps today's workout and recipes readable offline |
| Backend (`apps/api`) | NestJS 12, Prisma 7, PostgreSQL 16, argon2, sharp, web-push, `@nestjs/throttler`, `@nestjs/event-emitter` | a module per pillar; pillars talk through injected ports and events (`docs/contracts.md`) |
| Coaching engine (`packages/engine`) | pure TypeScript, no database, no framework | every rule unit-tested on its own; the engine owns every number |
| Contracts (`packages/contracts`) | zod 4 schemas and TypeScript interfaces | validation with the same schemas on both sides |
| MCP server (`apps/mcp`) | official TypeScript MCP SDK (streamable HTTP), MCP Apps (`@modelcontextprotocol/ext-apps`), Express 5, Vite single-file builds for the cards | a separate container that calls the API with the signed-in user's token |
| AI in the product | the Claude API (`@anthropic-ai/sdk`), server side only, for the coach chat | the rest of the judgement runs in the user's own Claude (`docs/product.md` §7b) |
| Infrastructure | Docker Compose, nginx (TLS, self-signed certificate made on first start), Mailpit for mail in dev | the subject's single command, HTTPS everywhere |
| Tests and CI | Vitest, GitHub Actions, Playwright (the CI browser check) | see Project management |

## Database schema

PostgreSQL 16 through Prisma, with a **multi-file schema**, one file per pillar in `apps/api/prisma/schema/`: `social.prisma` (crew, 13 models), `plan.prisma` (plan, 22 models), `platform.prisma` (platform, 4 models) and `base.prisma` (generator and datasource). Thirteen SQL migrations in `apps/api/prisma/migrations/` are applied when the API starts; CI fails when the schema and the migrations disagree. The diagrams and tables below are generated from the schema files.

Every person's data hangs off `User`, and plan's per-user tables hang off `Profile` (one per user); these relations are `onDelete: Cascade`, while the shared catalogs (ingredients, recipes, exercises, templates) belong to no user. Choices written in the schema: a friendship is one row per pair with the two ids sorted, so A→B and B→A can't both exist; an activity keeps its event's id, so the same event received twice is stored once; sessions, API keys, OAuth codes and refresh tokens are stored as hashes; a notification's text never holds a name, a weight or a calorie number.

**Accounts and crew** (`social.prisma`)

```mermaid
erDiagram
  User ||--o{ Session : "userId"
  User ||--o{ Friendship : "userLowId"
  User ||--o{ Friendship : "userHighId"
  Group ||--o{ GroupMember : "groupId"
  User ||--o{ GroupMember : "userId"
  Group ||--o{ Post : "groupId"
  User ||--o{ Post : "authorId"
  Post ||--o{ PostLike : "postId"
  User ||--o{ PostLike : "userId"
  Post ||--o{ PostComment : "postId"
  User ||--o{ PostComment : "authorId"
  User ||--o{ ActivityItem : "userId"
  ActivityItem ||--o{ ActivityCheer : "itemId"
  User ||--o{ ActivityCheer : "userId"
  User ||--o{ Notification : "userId"
  User |o--o{ Notification : "actorId"
  User ||--o| NotificationPref : "userId"
  User ||--o{ PushSubscription : "userId"
  User ||--o| Profile : "userId (plan.prisma)"
```

**Plan** (`plan.prisma`)

```mermaid
erDiagram
  User ||--o| Profile : "userId"
  Profile ||--o{ DailyLog : "userId"
  Profile ||--o{ Phase : "userId"
  Profile ||--o{ NutritionTarget : "userId"
  Profile ||--o{ EngineDecision : "userId"
  Profile ||--o{ ContextNote : "userId"
  RecipeTemplate |o--o{ Recipe : "templateId"
  Recipe ||--o{ RecipeItem : "recipeId"
  Ingredient ||--o{ RecipeItem : "ingredientId"
  Profile ||--o{ RecipeRating : "userId"
  Recipe ||--o{ RecipeRating : "recipeId"
  RecipeTemplate ||--o{ RecipeMedia : "templateId"
  Profile ||--o{ Meal : "userId"
  Recipe ||--o{ Meal : "recipeId"
  Meal ||--o{ MealIngredient : "mealId"
  Ingredient ||--o{ MealIngredient : "ingredientId"
  WorkoutTemplate ||--o{ WorkoutTemplateExercise : "templateId"
  Exercise ||--o{ WorkoutTemplateExercise : "exerciseId"
  Profile ||--o{ Workout : "userId"
  Workout ||--o{ WorkoutExercise : "workoutId"
  Exercise ||--o{ WorkoutExercise : "exerciseId"
  Workout ||--o{ SetLog : "workoutId"
  Exercise ||--o{ ExerciseVideo : "exerciseId"
  Profile ||--o{ ChatMessage : "userId"
```

**Platform** (`platform.prisma`). `ApiKey`, `OAuthCode` and `OAuthGrant` keep a `userId` without a foreign key, which would need a back-relation in crew's file: the GDPR deletion removes them, and a key whose user is gone is refused and deleted.

```mermaid
erDiagram
  OAuthClient ||--o{ OAuthCode : "clientId"
  OAuthClient ||--o{ OAuthGrant : "clientId"
  User ||..o{ ApiKey : "userId, no foreign key"
  User ||..o{ OAuthCode : "userId, no foreign key"
  User ||..o{ OAuthGrant : "userId, no foreign key"
```

<details>
<summary>Every model, its columns and keys</summary>

**`social.prisma`**

| Model (table) | Columns | Keys and constraints |
|---|---|---|
| `User` (`User`) | **id**, email (unique), passwordHash, displayName, avatarUrl, locale, termsAcceptedAt, lastSeenAt, createdAt, shareMisses | — |
| `Session` (`Session`) | **id**, userId, tokenHash (unique), expiresAt, createdAt | `@@index([userId])`; `@@index([expiresAt])`; userId → User |
| `Friendship` (`Friendship`) | **id**, userLowId, userHighId, requesterId, status, createdAt, acceptedAt | `@@unique([userLowId, userHighId])`; `@@index([userHighId])`; `@@index([requesterId, status])`; userLowId → User; userHighId → User |
| `Group` (`Group`) | **id**, name, createdAt | — |
| `GroupMember` (`GroupMember`) | groupId, userId, role, joinedAt | `@@id([groupId, userId])`; `@@index([userId])`; groupId → Group; userId → User |
| `Post` (`Post`) | **id**, groupId, authorId, body, hasPhoto, recipeId, recipeName, workout, createdAt | `@@index([groupId, createdAt(sort: Desc)])`; `@@index([authorId])`; groupId → Group; authorId → User |
| `PostLike` (`PostLike`) | postId, userId, createdAt | `@@id([postId, userId])`; `@@index([userId])`; postId → Post; userId → User |
| `PostComment` (`PostComment`) | **id**, postId, authorId, body, createdAt | `@@index([postId, createdAt])`; postId → Post; authorId → User |
| `ActivityItem` (`ActivityItem`) | **id**, userId, at, kind, label, isMiss, workoutId, recipeId, createdAt | `@@index([userId, at(sort: Desc)])`; userId → User |
| `ActivityCheer` (`ActivityCheer`) | itemId, userId, createdAt | `@@id([itemId, userId])`; `@@index([userId])`; itemId → ActivityItem; userId → User |
| `Notification` (`Notification`) | **id**, userId, kind, actorId, text, refType, refId, groupId, dedupeKey, readAt, createdAt | `@@unique([userId, dedupeKey])`; `@@index([userId, createdAt(sort: Desc)])`; `@@index([userId, readAt])`; userId → User; actorId → User |
| `NotificationPref` (`NotificationPref`) | **userId**, done, miss, social, rank | userId → User |
| `PushSubscription` (`PushSubscription`) | **id**, userId, endpoint (unique), p256dh, auth, createdAt | `@@index([userId])`; userId → User |

**`plan.prisma`**

| Model (table) | Columns | Keys and constraints |
|---|---|---|
| `Profile` (`profiles`) | **userId**, sex, birthYear, heightCm, job, goal, usualSteps, stepCap, diet, allergens, dislikes, maxMinutes, mealsPerDay, weeklyBudgetEur, store, trainingDays, place, sessionMin, experience, priorities, pain, sleepH, batchCook, adults, kids, shop, medicalCondition, noNumbers, healthConsentAt, createdAt, updatedAt | userId → User |
| `DailyLog` (`daily_logs`) | userId, date, weightKg, steps, kcal, fatigue | `@@id([userId, date])`; userId → Profile |
| `Phase` (`phases`) | **id**, userId, phase, startedAt, endedAt, maintenanceKcal, compositionReached, fatToleranceReached | `@@index([userId, startedAt])`; userId → Profile |
| `NutritionTarget` (`nutrition_targets`) | **id**, userId, validFrom, kcal, proteinG, fatG, carbsG, fibreG, floorKcal, kcalDelta, reason | `@@index([userId, validFrom])`; userId → Profile |
| `EngineDecision` (`engine_decisions`) | **id**, userId, at, kind, before, after, applied, reason | `@@index([userId, at])`; userId → Profile |
| `ContextNote` (`context_notes`) | **id**, userId, source, type, text, payload, active, createdAt | `@@index([userId, active])`; userId → Profile |
| `Ingredient` (`ingredients`) | **id**, ean (unique), name, brand, label, noun, kind, animal, allergens, kcal, proteinG, fatG, carbsG, fibreG, nutritionSource, source, packaging, packG, packEur, priceAt, pantry, cook | — |
| `RecipeTemplate` (`recipe_templates`) | **id**, meal, name, subtitle, minutes, difficulty, slots, fixed, steps, utensils, active | — |
| `Recipe` (`recipes`) | **id**, source, templateId, choices, name, subtitle, minutes, steps, utensils, tags, createdAt | templateId → RecipeTemplate |
| `RecipeItem` (`recipe_items`) | recipeId, ingredientId, grams, role | `@@id([recipeId, ingredientId])`; recipeId → Recipe; ingredientId → Ingredient |
| `RecipeRating` (`recipe_ratings`) | userId, recipeId, stars, ratedAt | `@@id([userId, recipeId])`; userId → Profile; recipeId → Recipe |
| `RecipeMedia` (`recipe_media`) | **id**, templateId, proteinId, prompt, url, reviewedBy, createdAt | `@@unique([templateId, proteinId])`; templateId → RecipeTemplate |
| `Meal` (`meals`) | **id**, userId, date, slot, recipeId, kcalTarget, proteinTarget, kcal, proteinG, pickedBy, eaten, note | `@@unique([userId, date, slot])`; userId → Profile; recipeId → Recipe |
| `MealIngredient` (`meal_ingredients`) | mealId, ingredientId, grams | `@@id([mealId, ingredientId])`; mealId → Meal; ingredientId → Ingredient |
| `Exercise` (`exercises`) | **id**, name, muscle, compound, home, areas, cue | — |
| `WorkoutTemplate` (`workout_templates`) | **id**, name, type, focus, minutes, rounds | — |
| `WorkoutTemplateExercise` (`workout_template_exercises`) | templateId, order, exerciseId, sets, repsMin, repsMax, loadKg, loadNote, restS, rir, workS | `@@id([templateId, order])`; templateId → WorkoutTemplate; exerciseId → Exercise |
| `Workout` (`workouts`) | **id**, userId, date, type, templateId, name, status, note, rounds, feltEasy | `@@unique([userId, date, type])`; userId → Profile |
| `WorkoutExercise` (`workout_exercises`) | workoutId, order, exerciseId, sets, repsMin, repsMax, loadKg, restS, rir, workS | `@@id([workoutId, order])`; workoutId → Workout; exerciseId → Exercise |
| `SetLog` (`set_logs`) | **id**, workoutId, exerciseId, setNo, repsTarget, loadTarget, repsDone, loadDone, rir, done, doneAt | `@@unique([workoutId, exerciseId, setNo])`; workoutId → Workout |
| `ExerciseVideo` (`exercise_videos`) | **id**, exerciseId, url, durationS, reviewedBy | exerciseId → Exercise |
| `ChatMessage` (`chat_messages`) | **id**, userId, thread, refId, role, content, createdAt | `@@index([userId, thread, createdAt])`; userId → Profile |

**`platform.prisma`**

| Model (table) | Columns | Keys and constraints |
|---|---|---|
| `ApiKey` (`ApiKey`) | **id**, userId, name, prefix, keyHash (unique), createdAt, lastUsedAt | `@@index([userId])` |
| `OAuthClient` (`OAuthClient`) | **id**, name, redirectUris, createdAt | — |
| `OAuthCode` (`OAuthCode`) | **codeHash**, clientId, userId, redirectUri, codeChallenge, expiresAt | `@@index([userId])`; clientId → OAuthClient |
| `OAuthGrant` (`OAuthGrant`) | **id**, clientId, userId, refreshHash (unique), sessionHash, sessionExpiresAt, createdAt, refreshedAt | `@@index([userId])`; clientId → OAuthClient |

</details>

## Features list

Who built each feature, from the merged pull requests (numbers in brackets).

| Feature | What it does | Who |
|---|---|---|
| Coaching engine | `packages/engine`: starting calories (Mifflin-St Jeor × activity), macros, phase decisions on the 7-day weight trend, grams per ingredient, weekly steps and calories, double progression, the recipe generator, validation of proposed changes (#5, #6) | Hugo |
| Onboarding | 17 questions, "building your plan" and the results with the engine's real numbers; one program for everyone after an eating-disorder answer, with a tick box (#8, #66, #72, #115) | Hugo |
| My data | KPIs, phase journey, weight, calories and steps charts, the decision log, date filters and CSV export; Quest Mode world map and fatigue check-in; Step Zero opens the cycle of lean bulks and resets (#7, #12, #67 to #69, #83, #85, #88, #93, #116, #124) | Hugo |
| My meals | week strip, 3D meal boxes, recipe page with grams, quick plan, weekly basket; a skipped meal asks what you ate instead, and calories are a weekly total (#11, #17, #19, #70, #94, #117, #118) | Hugo |
| My trainings | gym and no-excuse sessions, set-by-set logging, rest timer, demo clips, what changes next time (#10, #20, #22 to #24, #62, #64, #71, #75) | Hugo |
| Stretch room | yoga and stretching classes by body area (#90) | Hugo |
| Ask the coach | chat on every workout and meal, streamed from the Claude API, errors and per-user rate limit (#13, #31, #73, #89) | Hugo |
| Design components and PWA | `ui/` components, Quest Mode skin; installable PWA with today's workout and recipes offline (#14, #15, #65, #74) | Hugo |
| Accounts | sign up and log in with email and password (argon2), session cookie, welcome screen, auth schemas shared in `packages/contracts` (#9, #21, #120; signed-out visitors land on welcome, #114) | Nael, Adam |
| Settings | name, avatar, language, password, and every pillar's sections (#27; plan's "Your plan" #26, platform's API keys and Your data #42) | Nael, Hugo, Adam |
| Friends | search, requests, list, remove, online status (#29, #32) | Nael |
| Groups and feed | groups, posts, comments, cheers and nudges, automatic activity, Today board and week ranking (#34, #61, #82, #84, #87, #102; Quest Mode skin #80) | Nael, Hugo |
| Notifications | in-app notifications with the bell and panel, web push, preferences per kind; a notification never names a weight or a calorie (#106, commit `2550d0a`) | Nael |
| Real-time updates | one WebSocket per tab at `/api/ws`: friends online and offline, new posts, comments, likes, activity, cheers and notifications pushed to every open tab; at most 5 sockets a user, reconnect with backoff, polling kept as a fallback (#127) | Nael |
| Public API | `/api/v1` with API keys, 60 requests a minute per key, OpenAPI docs (#40, #44) | Adam |
| MCP server | OAuth 2.1 sign-in (#43, #48), the tools (#6, #7, #8, #16), "Use with Claude" page (#46), `try-with-claude` (#54 to #57, #119) | Adam, Hugo |
| Cards in Claude (MCP Apps) | Today's Quests, Training, Today's Meal, Friends and the Carrefour supply run (#2, #110, #111, #121); Progress, Weekly review and Week plan, the Carrefour flow tested, card fixes (#122, #123, #126, #128 to #133) | Hugo, Maxime |
| GDPR | JSON export and account deletion with confirmation emails, files deleted too (#41, #52); Privacy Policy and Terms of Service (#37) | Adam |
| Docker, HTTPS and CI | single command over HTTPS, migration drift, browser console check, MCP SDK client check, ESLint (#35, #39, #45, #53, #112; healthcheck #33, console check fix #78) | Adam, Hugo |

## Modules

The subject asks for 14 points; we planned 18 (`docs/product.md` §8) and also built two stretch modules, real-time features and advanced 3D graphics: 22 points. Status on `main` at `c6fb366`.

| Module | Type | Points | Who | Status |
|---|---|---|---|---|
| Frameworks, frontend and backend (React, NestJS) | Major | 2 | everyone | done |
| LLM system interface ("Ask the coach") | Major | 2 | Hugo | done |
| Advanced analytics dashboard (My data) | Major | 2 | Hugo | done |
| Advanced 3D graphics (three.js): the live worlds | Major | 2 | Hugo | done (#93 to #101, #103 to #105, #109, #124; the kitchen room #94) |
| PWA | Minor | 1 | Hugo | done |
| Standard user management | Major | 2 | Nael | done |
| User interaction (groups, feed, comments, profiles) | Major | 2 | Nael | done (group posts serve as the basic chat, as the crew brief plans) |
| Notification system | Minor | 1 | Nael | done (#106, `2550d0a`) |
| Real-time features with WebSockets | Major | 2 | Nael | done (#127): updates pushed to every client, connect and disconnect handled (presence, reconnect with backoff, oldest socket closed past 5), each event sent once to the users concerned |
| Public API | Major | 2 | Adam | done |
| Module of choice: MCP server | Major | 2 | Adam, Hugo, Maxime | done, eight cards in Claude, Carrefour flow tested (#128) |
| ORM (Prisma) | Minor | 1 | Adam, each pillar for its own schema file | done |
| GDPR | Minor | 1 | Adam | done |
| **Total** | | **22** | | all on `main` |

Stretch modules from `docs/product.md` §8, not claimed: OAuth 2.0 with 42 (the 42 button is shown as in the prototype, not wired), gamification, i18n. Custom design system: the `ui/` components are built (#14), not claimed.

### Module of choice: MCP server (why it's worth a major module)

Stepzero does the maths for free (grams, loads, step targets); anything that needs judgement, such as planning next week's meals or reviewing the week, runs in the user's own Claude, on their own subscription, through our MCP server at `/mcp`. Claude proposes, the engine checks every number before saving (`docs/product.md`, §7 and §7b). It also lets the user shop: their Claude has Carrefour's connector, finds the products, sends them to our `set_week_meal_plan`, and adds the cart we return. Our server could not do this on its own. Building it meant a remote MCP server over streamable HTTP, an OAuth 2.1 authorization server that follows the MCP authorization spec, tools that act as the signed-in person, and MCP Apps cards rendered inside Claude, all proved end to end in CI with the official MCP SDK client.

- Sign-in follows the MCP authorization spec: OAuth 2.1 with PKCE and dynamic client registration, served by the API (`/api/oauth/*`, metadata at `/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource/mcp`). The person signs in with their Stepzero account and allows access; every tool then acts as them. Connected apps are listed and disconnected on the same page.
- 25 tools. To read: `get_today_plan`, `get_workout`, `get_meal`, `get_meals`, `get_week_meal_plan`, `get_meal_brief`, `get_shopping_list`, `list_recipes`, `get_week_review`, `get_progress`, `show_progress`, `get_crew_board`. To act: `log_steps`, `log_weight`, `log_set`, `finish_workout`, `skip_workout`, `mark_meal`, `set_week_meal_plan`, `propose_changes`, `add_context_note`, `prepare_grocery_handoff`, `crew_cheer`, `prepare_crew_post`, `publish_crew_post`.
- In Claude, eight tools open **Stepzero cards** (MCP Apps): Today's Quests (weight, steps, what is left), Training (log every set, demo clips), Today's Meal (recipe, "I cooked it"), Friends (ranking, posts, cheers), the Carrefour supply run (the week's list, handed to the Carrefour connector), Progress (7-day weight average, the journey, the engine's last decision), Weekly review (done and missed, what should change) and Week plan (the week's dinners, the basket against the budget). Every tool also answers in text. How they work, how to look at them without Claude, and what is left: `docs/quest-kit/README.md`.

### Advanced 3D graphics: the live worlds

Every phase of the plan is a world the user climbs through on My data, drawn live with three.js: Pre-prep, The Grind, Reverse Diet, Step Zero, Lean Bulk, Reset and Disneyland, seven worlds in all, plus a 3D kitchen behind My meals (`apps/web/src/features/platform/world/`, one config per world).

- **An immersive environment:** each world is a full 3D scene (terrain, landmarks, sky, fog, water, lava, petals, braziers) that the pixel-art athlete walks, runs, jumps, dives and swims through, with sprite animations timed from the art pack. The scene is rendered at a low resolution and scaled up with nearest-neighbour sampling, so 3D depth keeps a pixel-art look.
- **Advanced rendering:** directional and point lights (the braziers and the cairn's lantern light the scene around them), distance fog per world, instanced meshes for the grass, reeds and scattered stones (close to a thousand grass tufts in the greener worlds, drawn in a handful of calls), a patched shader (`onBeforeCompile`) that sways the grass in the wind, light masks and animated water and lava textures, and camera rigs per world (a summit shot, a lake shot).
- **Tied to the user's real progress:** the world is the user's current phase; the athlete walks along the route as the user scrolls and as today's quests get done; the lantern burns as bright as the share of quests done; a completed day or a new phase makes the athlete celebrate. Disneyland only opens after a reset (#109).
- **Smooth on any device:** the scene loads its images before it fades in, a lite mode (fewer layers, 30 fps) serves small screens and modest devices, and the 2D scene takes over without WebGL 2, on a software renderer, or with reduced motion (`support.ts`).

### Public API

`/api/v1`, documented at https://localhost:8443/api/docs (OpenAPI 3.1: `/api/v1/openapi.json`).

- Keys are created and revoked in Settings, API keys; shown once, stored as a SHA-256 hash. Send one as `Authorization: Bearer <key>` or `X-API-Key: <key>`.
- 60 requests a minute per key (`PUBLIC_API_RATE_LIMIT`), with `RateLimit-*` headers and `429` + `Retry-After` past it.
- Endpoints: `GET today`, `meals`, `meal-brief`, `shopping-list`, `recipes`, `week-review`, `progress`; `PUT steps/{date}`, `weight/{date}`; `POST notes`; `DELETE key` (revokes the key that calls it).

### ORM

Prisma with one schema file per pillar (`apps/api/prisma/schema/`), SQL migrations (`apps/api/prisma/migrations/`) applied when the API starts, and a seed with a dev user who has a full plan. CI fails when the schema and the migrations disagree.

### GDPR

Settings, Your data: download everything the account holds as one JSON file, or delete the account after typing DELETE; both send a confirmation email (Mailpit in dev). Each pillar exports and erases its own data (`UserDataProvider`); the deletion also removes the files kept on disk (avatar, post photos). The Privacy Policy and Terms of Service are linked in the footer.

## Individual contributions

From `git log` on `main` at `c6fb366` (18 December 2026).

| Member | Merged pull requests | Commits on `main` | Commits touching: plan | crew | platform | claude cards | API tests | migrations | web assets | docs |
|---|---|---|---|---|---|---|---|---|---|---|
| Hugo | 79 | 79 | 45 | 4 | 45 | 4 | 14 | 5 | 15 | 24 |
| Nael | 15 | 15 | 1 | 15 | 4 | 0 | 10 | 5 | 1 | 7 |
| Adam | 28 | 28 | 0 | 0 | 27 | 0 | 5 | 2 | 0 | 6 |
| Maxime | 9 | 9 | 0 | 0 | 2 | 9 | 0 | 0 | 0 | 0 |

Commits are counted on `main`'s first-parent history: one squash-merged pull request is one commit (Maxime's Progress card, #122, was a merge commit and counts once). Plan, crew, platform and claude cards are the paths of `CLAUDE.md` §1; API tests are `apps/api/test/`, migrations `apps/api/prisma/migrations/`, web assets `apps/web/public/` (clips and art), docs `docs/`; `package.json`, lockfile and build-info changes are not counted. A commit counts once in every column it touches. One more commit, the first one (the skeleton, `e52c5d1`), is authored by Claude and is in no row.

- **Hugo** (plan): the coaching engine (#5), the plan tables and API (#6, #7), onboarding (#8, #115), My trainings (#10), My meals (#11, #117, #118), My data (#12, #116, #124), Ask the coach (#13), the `ui/` components (#14), the PWA (#15), the stretch room (#90); the exercise clips (#20, #22 to #24, #62, #64); Quest Mode and the live worlds of each phase (#65, #67 to #77, #93 to #101, #103 to #105, #109); on platform and claude paths, the Today card (#2), the Quest Kit cards (#110, #111), the Carrefour handoff quantities (#121), the AdherencePort contract (#86), `try-with-claude` up to 5 hours (#119) and fixes to the shell and CI (#30, #33, #78, #92). The platform brief credits him with the project skeleton.
- **Nael** (crew): accounts (#9), the welcome screen (#21), settings (#27), friends (#29, #32), groups (#34, #61), activities and the Today board (#82, #84), adherence from plan (#102), notifications (#106 and the frontend, `2550d0a`), the auth schemas moved to `packages/contracts` (#120), real-time updates over WebSockets (#127), fixes (#125).
- **Adam** (platform): CI over HTTPS with migration drift, the browser console check, the MCP SDK client check and ESLint (#35, #39, #45, #53, #112), the public API (#40, #44), GDPR (#41, #52), Privacy Policy and Terms (#37), the Settings sections for API keys and data (#42), the MCP server's OAuth 2.1 sign-in (#43, #48), the "Use with Claude" page (#46), `try-with-claude` (#54 to #57), fixes (#38, #47, #59, #114), the README and briefs (#36, #49, #51, #58, #113), CODEOWNERS (#63).
- **Maxime** (claude): the Progress card (#122, #123), the Weekly review card (#126), the Week plan card with the Carrefour flow tested end to end (#128), and fixes to the cards: Quests hides every number for people who asked for no numbers (#129), Friends matches rows by id (#130), slow motion no longer restarts the clip (#131), a skipped recipe asks what was eaten (#132), full-screen cook mode (#133).

### Challenges faced and how they were overcome

- **Hugo.** *Real exercise footage for free:* the first clips were AI-generated and the clip libraries we found were paid. He used public-domain U.S. Marine Corps and Army demos (DVIDS, H2F) and CC BY-SA clips from wger, cut and credited (#62, #64). *Numbers that follow the coach's guide:* every rule lives in the pure `packages/engine`, unit-tested, so changes such as the weekly calorie total (#118) or the lean bulk and reset cycle (#116) can't break another rule silently. *Working alone on one pillar:* stubs with the prototype's data at every seam until the other pillar merged.
- **Nael.** *WebSockets under React StrictMode:* the first socket's late close event dropped the current one and left two sockets open; `onclose` now ignores a socket that is no longer current, with tests for that sequence. *Too many tabs:* past 5 sockets the server closes the oldest with 4429, and tabs kept evicting each other every second; a 4429 now stops the automatic reconnect and that tab falls back to polling (#127).
- **Adam.** *Letting the Claude app reach a local stack:* Cloudflare's quick-tunnel API refused the CI runner (429), so `try-with-claude` retries and falls back to a localhost.run tunnel (#55, #56). *MCP clients that ask for a client secret:* the OAuth registration answers with a public client using PKCE only, as RFC 7591 allows (#48). *Proving the whole stack on every pull request:* a clean `docker compose up --build`, the MCP SDK client signing in, and a browser that fails on any console warning (#35, #45, #53).
- **Maxime.** *Joining once the product was built:* he started from the Quest Kit handoff (`docs/quest-kit/README.md`) and the existing tools, and kept to the rules that make the cards trustworthy: the engine owns every number, friends never see weight or calories (#129, #130). *Carrefour:* the card only hands the week's list to Claude, which uses Carrefour's own connector to build the basket; he tested that flow (#128).

## Repository layout

| Path | What | Pillar |
|---|---|---|
| `apps/web` | React + Vite + Tailwind app | `features/plan`, `ui/`: plan · `features/social`: crew · the rest: platform |
| `apps/api` | NestJS + Prisma API, `/api` | `src/plan`: plan · `src/social`, `src/auth`: crew · the rest: platform |
| `apps/mcp` | MCP server for Claude, `/mcp`, and the eight cards shown in Claude (MCP Apps): `docs/quest-kit/` | `views/`, `src/apps/`: claude · the rest: platform |
| `packages/engine` | coaching rules, pure TypeScript | plan |
| `packages/contracts` | shared interfaces and zod schemas | platform (changes approved by all) |
| `infra/`, `docker-compose.yml`, `.github/` | nginx with TLS, Docker, CI | platform |
