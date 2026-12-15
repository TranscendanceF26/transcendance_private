*This project has been created as part of the 42 curriculum by ajlidi.*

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
- **Stepzero in Claude**: an MCP server, so the user can run their week from their own Claude, including the Carrefour shopping run.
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

`.env.example` lists every variable with a safe dummy value. The in-app coach chat calls the Claude API with `ANTHROPIC_API_KEY`, server side only (`docs/product.md`, §7b).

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

- **To build the project.** Each brief in `docs/briefs/` starts with a prompt to paste into Claude, and `CLAUDE.md` holds the rules every AI agent follows in this repo (stay in your pillar's paths, follow the prototype and `docs/product.md` for every number, keep secrets out). The commits and pull requests record it: on `main` at `45ffc1c`, 72 of Hugo's 72 merged pull requests, 10 of Nael's 11 and 7 of Adam's 25 credit Claude in their commit or description (Claude Code, or a `Co-authored-by: Claude` line naming Claude Opus 5.5, Claude Sonnet 5.5 or Claude Fable 5.2). The first commit on `main`, the project skeleton with the team rules and product docs, is authored by Claude.
  - **ajlidi (platform):** the CI, the public API, GDPR and the MCP server with its OAuth sign-in were written with Claude Code agents working from the platform brief and `CLAUDE.md`. Each change was checked by its pull request's CI before merging: typecheck, unit tests, migrations, a clean `docker compose up --build` over HTTPS with the browser console check, and the official MCP SDK client signing in end to end.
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
| Hugo | | `hugo-esposito-farese` | Product Owner + Developer | plan (Goal 1) | The plan: onboarding, the engine (targets, grams, progression, steps, nightly loop), My trainings, My meals, My data, the in-app coach chat, the `ui/` components |
| Nael | | `NaelEdah-Tally` | Tech Lead + Developer | crew (Goal 2) | The crew: accounts, settings, friends, groups and feed, notifications. Guards the stack and the API conventions, reviews every change to the contracts |
| Adam | `ajlidi` | `adamlepelletier923-gif` | Tech Lead + Developer | platform (Goal 3) | The platform and Claude: Docker, nginx, CI, the Prisma setup, the public API, the MCP server, GDPR. Keeps the board and the contributions table of this README |
| Maxime | | `maxime2542` | Claude experience (joins after the build) | claude (Goal 4) | Every important screen as an MCP Apps card inside Claude (`docs/mcp-apps.md`) |

## Project management

- **Work split.** Four pillars, one owner each (`CLAUDE.md` §1): three people build the product, each alone on their pillar; the fourth turns it into a Claude experience once it is built. Each owner has a brief (`docs/briefs/`) with a mission, the modules they deliver and an ordered backlog. Nobody edits another pillar's files: the seams are TypeScript interfaces and zod schemas in `docs/contracts.md` and `packages/contracts/`, with stubs on your own side until the other pillar merges (`docs/product.md` §11: no shared tasks or meetings).
- **Tracking.** Progress is the checkbox backlog in each brief (`docs/briefs/goal-1-plan.md` to `goal-4-claude.md`); the shared plan is a Claude artifact linked from `docs/product.md` §11.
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

PostgreSQL 16 through Prisma, with a **multi-file schema**, one file per pillar in `apps/api/prisma/schema/`: `social.prisma` (crew, 13 models), `plan.prisma` (plan, 22 models), `platform.prisma` (platform, 4 models) and `base.prisma` (generator and datasource). Twelve SQL migrations in `apps/api/prisma/migrations/` are applied when the API starts; CI fails when the schema and the migrations disagree. The diagrams and tables below are generated from the schema files.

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
| Onboarding | 17 questions, "building your plan" and the results with the engine's real numbers; one program for everyone after an eating-disorder answer, with a tick box (#8, #66, #72) | Hugo |
| My data | KPIs, phase journey, weight, calories and steps charts, the decision log, date filters and CSV export; Quest Mode world map and fatigue check-in (#7, #12, #67 to #69, #83, #85, #88, #93) | Hugo |
| My meals | week strip, 3D meal boxes, recipe page with grams, quick plan, weekly basket (#11, #17, #19, #70, #94) | Hugo |
| My trainings | gym and no-excuse sessions, set-by-set logging, rest timer, demo clips, what changes next time (#10, #20, #22 to #24, #62, #64, #71, #75) | Hugo |
| Stretch room | yoga and stretching classes by body area (#90) | Hugo |
| Ask the coach | chat on every workout and meal, streamed from the Claude API, errors and per-user rate limit (#13, #31, #73, #89) | Hugo |
| Design components and PWA | `ui/` components, Quest Mode skin; installable PWA with today's workout and recipes offline (#14, #15, #65, #74) | Hugo |
| Accounts | sign up and log in with email and password (argon2), session cookie, welcome screen (#9, #21) | Nael |
| Settings | name, avatar, language, password, and every pillar's sections (#27; plan's "Your plan" #26, platform's API keys and Your data #42) | Nael, Hugo, Adam |
| Friends | search, requests, list, remove, online status (#29, #32) | Nael |
| Groups and feed | groups, posts, comments, cheers and nudges, automatic activity, Today board and week ranking (#34, #61, #82, #84, #87, #102; Quest Mode skin #80) | Nael, Hugo |
| Notifications | backend on `main` (#106); the bell and panel are in an open pull request (#108) | Nael |
| Public API | `/api/v1` with API keys, 60 requests a minute per key, OpenAPI docs (#40, #44) | Adam |
| MCP server | OAuth 2.1 sign-in (#43, #48), the tools (#6, #7, #8, #16), the Today card (#2) and the Quest Kit cards (#110), "Use with Claude" page (#46), `try-with-claude` (#54 to #57) | Adam, Hugo |
| GDPR | JSON export and account deletion with confirmation emails, files deleted too (#41, #52); Privacy Policy and Terms of Service (#37) | Adam |
| Docker, HTTPS and CI | single command over HTTPS, migration drift, browser console check, MCP SDK client check (#35, #39, #45, #53; healthcheck #33, console check fix #78) | Adam, Hugo |

## Modules

The subject asks for 14 points; we planned 18 (`docs/product.md` §8). Status on `main` at `45ffc1c`.

| Module | Type | Points | Who | Status |
|---|---|---|---|---|
| Frameworks, frontend and backend (React, NestJS) | Major | 2 | everyone | done |
| LLM system interface ("Ask the coach") | Major | 2 | Hugo | done |
| Advanced analytics dashboard (My data) | Major | 2 | Hugo | done |
| PWA | Minor | 1 | Hugo | done |
| Standard user management | Major | 2 | Nael | done |
| User interaction (groups, feed, comments, profiles) | Major | 2 | Nael | done (group posts serve as the basic chat, as the crew brief plans) |
| Notification system | Minor | 1 | Nael | in progress: backend merged (#106), frontend open (#108) |
| Public API | Major | 2 | Adam | done |
| Module of choice: MCP server | Major | 2 | Adam, Hugo | done; left in the brief: a person signing in from the Claude app, and the Carrefour flow end to end |
| ORM (Prisma) | Minor | 1 | Adam, each pillar for its own schema file | done |
| GDPR | Minor | 1 | Adam | done |
| **Total** | | **18** | | 17 on `main`, 1 in progress |

Stretch modules from `docs/product.md` §8, not claimed: real-time WebSockets and OAuth 2.0 with 42 (the code leaves both for later: the feeds poll every 30 s, and the 42 button is shown as in the prototype), gamification, i18n. Custom design system: the `ui/` components are built (#14).

### Module of choice: MCP server (why it's worth a major module)

Stepzero does the maths for free (grams, loads, step targets); anything that needs judgement, such as planning next week's meals or reviewing the week, runs in the user's own Claude, on their own subscription, through our MCP server at `/mcp`. Claude proposes, the engine checks every number before saving (`docs/product.md`, §7 and §7b). It also lets the user shop: their Claude has Carrefour's connector, finds the products, sends them to our `set_week_meal_plan`, and adds the cart we return. Our server could not do this on its own. Building it meant a remote MCP server over streamable HTTP, an OAuth 2.1 authorization server that follows the MCP authorization spec, tools that act as the signed-in person, and MCP Apps cards rendered inside Claude, all proved end to end in CI with the official MCP SDK client.

In Claude, the tools that show something open **Stepzero cards** (MCP Apps): Today's Quests (weight, steps, what is left), Training (log every set), Today's Meal (recipe, "I cooked it"), Friends (ranking, posts) and the Carrefour supply run (the week's list, handed to the Carrefour connector). Every tool also answers in text. How they work, how to look at them without Claude, and what is left: `docs/quest-kit/README.md`.

- Sign-in follows the MCP authorization spec: OAuth 2.1 with PKCE and dynamic client registration, served by the API (`/api/oauth/*`, metadata at `/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource/mcp`). The person signs in with their Stepzero account and allows access; every tool then acts as them. Connected apps are listed and disconnected on the same page.
- Tools: `get_today_plan` (shown as a card in Claude), `get_workout`, `get_meal`, `get_week_meal_plan`, `get_meal_brief`, `get_shopping_list`, `list_recipes`, `set_week_meal_plan`, `propose_changes`, `get_week_review`, `get_progress`, `log_steps`, `log_weight`, `mark_meal`, `skip_workout`, `add_context_note`.
- In Claude, the tools that show something open **Stepzero cards** (MCP Apps): Today's Quests (weight, steps, what is left), Training (log every set), Today's Meal (recipe, "I cooked it"), Friends (ranking, posts) and the Carrefour supply run (the week's list, handed to the Carrefour connector). Every tool also answers in text. How they work, how to look at them without Claude, and what is left: `docs/quest-kit/README.md`.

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

From `git log` and the merged pull requests on `main` at `45ffc1c` (15 December 2026).

| Member | Merged pull requests | Commits on `main` | Commits touching: plan | crew | platform | claude cards | API tests | migrations | web assets | docs |
|---|---|---|---|---|---|---|---|---|---|---|
| Hugo | 72 | 72 | 40 | 4 | 42 | 2 | 12 | 4 | 15 | 22 |
| Nael | 11 (2 more open: #60, #108) | 11 | 1 | 11 | 1 | 0 | 8 | 5 | 0 | 5 |
| Adam | 25 | 25 | 0 | 0 | 24 | 0 | 5 | 2 | 0 | 4 |
| Maxime | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Plan, crew, platform and claude cards are the paths of `CLAUDE.md` §1; API tests are `apps/api/test/`, migrations `apps/api/prisma/migrations/`, web assets `apps/web/public/` (clips and art), docs `docs/`; `package.json`, lockfile and build-info changes are not counted. A commit counts once in every column it touches. One more commit, the first one (the skeleton), is authored by Claude.

- **Hugo** (plan): the coaching engine (#5), the plan tables and API (#6, #7), onboarding (#8), My trainings (#10), My meals (#11), My data (#12), Ask the coach (#13), the `ui/` components (#14), the PWA (#15), the stretch room (#90); the exercise clips (#20, #22 to #24, #62, #64); Quest Mode and the live worlds of each phase (#65, #67 to #77, #93 to #101, #103 to #105, #109); on platform and claude paths, the Today card (#2), the Quest Kit cards (#110, #111), the AdherencePort contract (#86) and fixes to the shell and CI (#30, #33, #78, #92). The platform brief credits him with the project skeleton.
- **Nael** (crew): accounts (#9), the welcome screen (#21), settings (#27), friends (#29, #32), groups (#34, #61), activities and the Today board (#82, #84), adherence from plan (#102), notifications backend (#106). Open: notifications frontend (#108), contracts move (#60).
- **Adam** (platform): CI over HTTPS with migration drift, the browser console check and the MCP SDK client check (#35, #39, #45, #53), the public API (#40, #44), GDPR (#41, #52), Privacy Policy and Terms (#37), the Settings sections for API keys and data (#42), the MCP server's OAuth 2.1 sign-in (#43, #48), the "Use with Claude" page (#46), `try-with-claude` (#54 to #57), fixes (#38, #47, #59), the README and briefs (#36, #49, #51, #58), CODEOWNERS (#63).
- **Maxime** (claude): Goal 4 starts after the build; no commit on `main` yet (the Quest Kit cards in his paths were built by Hugo, #110).

## Repository layout

| Path | What | Pillar |
|---|---|---|
| `apps/web` | React + Vite + Tailwind app | `features/plan`, `ui/`: plan · `features/social`: crew · the rest: platform |
| `apps/api` | NestJS + Prisma API, `/api` | `src/plan`: plan · `src/social`, `src/auth`: crew · the rest: platform |
| `apps/mcp` | MCP server for Claude, `/mcp`, and the five Quest Kit cards shown in Claude (MCP Apps): `docs/quest-kit/` | `views/`, `src/apps/`: claude · the rest: platform |
| `packages/engine` | coaching rules, pure TypeScript | plan |
| `packages/contracts` | shared interfaces and zod schemas | platform (changes approved by all) |
| `infra/`, `docker-compose.yml`, `.github/` | nginx with TLS, Docker, CI | platform |
