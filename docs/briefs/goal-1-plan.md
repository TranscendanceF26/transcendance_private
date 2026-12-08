# Goal 1 — The plan (owner: hugo)

## Paste this to your Claude (or agent) to start

> You are helping me build the **plan** pillar of Stepzero, a ft_transcendence project. Read `CLAUDE.md`, `docs/product.md`, `docs/contracts.md` and this brief (`docs/briefs/goal-1-plan.md`) before doing anything. Only edit the paths my pillar owns (CLAUDE.md, section 1). The prototype in `docs/prototype/` is the spec for every screen and word. Work on a branch named `plan/<topic>`, commit with Conventional Commits (`feat(plan): …`), and open a pull request; never push to `main`. Start with the next unchecked task in the backlog below and tell me your plan before writing code.

## Mission

The user never decides what to eat, how much, or what to lift. The plan pillar is the **brain and everything the user follows every day**: it turns onboarding answers into targets, weighs every ingredient, sets every rep and load, and recalculates all of it every night from what really happened.

This is a full-stack pillar: the rules engine, its database tables and API, and its screens. It is not "the front end".

**Done when**: a new user finishes onboarding and gets today's workout and meals, weighed to the gram; they log steps, weight and their sets; the next day's numbers change according to the rules in `docs/product.md`.

## Modules you deliver (5 points)

| Module | Points | Where |
|---|---|---|
| LLM system interface | Major, 2 | "Ask the coach" chat on every workout and recipe: streaming answers, error states, per-user rate limit. Keep it small: it's for the module's points and for users without Claude (Claude users talk to Claude) |
| Advanced analytics dashboard | Major, 2 | My data: KPIs, journey, weight / calories / steps charts, date filters, export |
| PWA | Minor, 1 | installable; today's workout and recipes readable offline |

Stretch, only if ahead: the custom design system minor (the `ui/` components, at least 10).

## You own

`packages/engine/`, `apps/api/src/plan/`, `apps/api/prisma/schema/plan.prisma`, `apps/web/src/features/plan/`, `apps/web/src/ui/`.

## You provide to the others (docs/contracts.md)

- `EnginePort`, bound to the `ENGINE_PORT` token: platform's public API and MCP server call it.
- `ActivityEvent`s on the event bus (`activity.created`): crew turns them into feed items and notifications. Labels never contain a weight or a calorie number.
- A `UserDataProvider` for GDPR export and deletion of your tables.
- A `SettingsSection` "Your plan" (weight, meals per day, budget, what the coach remembers) for crew's Settings page.
- Your `FeatureRoutes` (My trainings, My meals, My data, onboarding) for platform's app shell.

## You use (stub until merged)

- `CurrentUser` / `AuthGuard` from crew: until login exists, platform's dev guard gives you the seeded dev user.
- The app shell and `docker compose` from platform: already on `main`. Your placeholder pages are in `apps/web/src/features/plan/`, your Nest module in `apps/api/src/plan/` (with an example `GET /api/plan/today` through `ENGINE_PORT`), and `packages/engine/` has an example rule (`macrosFor`) with its tests.

## Backlog (in order)

- [x] **Engine, pure TypeScript with unit tests** (`packages/engine/`), every rule from `docs/product.md`. Thresholds the program doesn't fix are marked DEFAULT in `packages/engine/src/rules.ts` and justified in `docs/engine-defaults.md`:
    - [x] BMR (Mifflin-St Jeor) × activity from steps and job → starting calories; never below BMR.
    - [x] Macros: protein 1.6–2.2 g/kg, fat ~1 g/kg, carbs the rest, fibre 15 g per 1,000 kcal; changes are ±200 kcal on carbs only.
    - [x] Phase decisions on the 7-day weight trend, 72 h after the last change (§3.4 table, one test per row).
    - [x] Grams per ingredient: port `portion()` from the prototype. Calories first (the coach): every meal hits its kcal; protein and carb sources are balanced towards the protein target, then scaled together to land the kcal. Round to 5 g.
    - [x] Steps: weekly target and "steps needed per remaining day". Calories too are a weekly total: `kcalPerRemainingDay` (never under the floor).
    - [x] Training: weekly volume per muscle by priority, double progression (+2.5 kg upper / +5 kg lower), missed sessions don't progress, no-excuse progression.
    - [x] Quick plan: 7 dinners that share ingredients and stay under budget, no same dinner two days running, lunch = yesterday's dinner.
    - [x] Validation of proposed changes (`proposeChanges`): calorie floor, injured areas, budget; every refusal has a readable reason.
- [ ] **Data**: `plan.prisma` with profiles, daily_logs, phases, nutrition_targets, engine_decisions, exercises, workouts, set_logs, ingredients, recipes, recipe_ingredients, meals, meal_ingredients, context_notes, chat_messages, exercise_videos, recipe_media (`docs/product.md` §10). Seed: the coach's exercises and the prototype's recipes and ingredients.
- [ ] **API** (`apps/api/src/plan/`): onboarding answers → profile; today's plan; week plan; logs (steps, weight, sets, fatigue); progress; implement `EnginePort`; nightly recompute job; emit `ActivityEvent`s; `UserDataProvider`.
- [ ] **Onboarding screens**: port `docs/prototype/onboarding.html` (17 questions, results page). An eating-disorder "yes" hides every calorie number and removes the deficit.
- [ ] **My trainings**: gym and no-excuse cards, session page with set-by-set logging, rest timer, demo clips, "what changes next time".
- [ ] **My meals**: week strip with arrows (this week / next week), meal boxes, recipe page with grams, next week "Not planned yet" + Quick plan, weekly basket.
- [ ] **My data**: KPIs, journey, charts, decision log with reasons, date filters, export (CSV).
- [ ] **Ask the coach**: chat drawer, streaming (Server-Sent Events), errors, rate limit; each message becomes a context note. Model: the **Claude API**, called only from the API server (`ANTHROPIC_API_KEY` and `COACH_MODEL` in `.env`, default `claude-haiku-5-5`; never in the browser) with the official `@anthropic-ai/sdk`, streamed to the browser. Cap the cost: a per-user rate limit (e.g. 30 messages a day), a short system prompt with the user's context notes, prompt caching on it. The model only proposes context notes and changes; the engine validates them.
- [ ] **`ui/` components** from the prototype: button, chip, card, dialog, sheet, tabs, week strip, field, toggle, toast. Others can use Tailwind until these land.
- [ ] **PWA**: vite-plugin-pwa, cache today's plan and recipes.

## Watch out

- The engine owns every number. The coach chat and Claude can only propose; the engine validates.
- Friends never see weight, calories or health answers: check every `ActivityEvent` label.
- Don't commit the coach's PDF. The rules in `docs/product.md` are enough.
