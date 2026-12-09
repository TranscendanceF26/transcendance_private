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
    - [x] Meals with Claude: `get_meal_brief`, `set_week_meal_plan` with Carrefour products (nutrition from Open Food Facts by EAN, `products.ts`), cart of EAN × packs for Carrefour's `add_to_cart`.
    - [x] Recipe generator, the fallback without Claude (`generator.ts`, `catalog.ts`): templates × ingredient catalog → dishes that fit each user's diet, allergies, dislikes and cooking time; ranked weekly menu; swap a protein; ratings; the engine's week plan (shared ingredients, under budget, lunch = yesterday's dinner).
    - [x] Validation of proposed changes (`proposeChanges`): calorie floor, injured areas, budget; every refusal has a readable reason.
- [x] **Data**: `plan.prisma`: profiles, daily_logs, phases, nutrition_targets, engine_decisions, context_notes, ingredients (shop products by EAN), recipe_templates, recipes, recipe_items, recipe_ratings, recipe_media, meals, meal_ingredients, exercises, workout_templates, workout_exercises, workouts, set_logs, exercise_videos, chat_messages. Every per-user table hangs off `profiles`. Seed: the fallback catalog (real Carrefour products) and templates from the engine, the prototype's exercises and programs, a fully onboarded dev user.
- [x] **API** (`apps/api/src/plan/`): `PlanEngine` implements `EnginePort` (FakeEngine deleted); onboarding → profile, pre-prep, first target; today's plan (fills the week if empty, creates the day's workout with progression); menu, recipes, generate week, set week (checked: diet, budget), swap, rate, shopping list, week review, proposed changes, logs (steps, weight, fatigue); nightly decision job (`NIGHTLY`, `NIGHTLY_HOUR`), meals re-sized when calories change. Database tests: `pnpm --filter @stepzero/api test:db`.
- [x] **API, tracking**: training week, workout of a day, set logging (`set_logs`, corrections allowed), finish (returns what changes next time) or skip with a reason, past workouts closed every night; meals eaten/skipped (calories eaten feed the weekly total); My data (`GET /api/plan/progress`: KPIs, journey, daily series, decision log, date range; CSV export); `ActivityEvent`s (workout done/missed, meals on/off target, step target, new phase, week planned; labels checked for health data); GDPR `PlanUserData`. MCP: `get_progress`, `log_weight`, `mark_meal`, `skip_workout`.
- [x] **Onboarding screens**: `/onboarding` (`apps/web/src/features/plan/onboarding/`), the prototype's 17 questions, "building your plan" and a results page with the engine's real numbers (targets, journey, training week, first week of dinners, basket vs budget). Every answer is saved (profile columns, or context notes Claude reads); the plan tabs send users without a plan to onboarding (`GET /api/plan/status`). An eating-disorder "yes" hides every calorie number (`showNumbers: false` in the results, My data and Claude's meal brief) and removes the deficit (pre-prep → Step Zero). Shared controls in `ui/controls.tsx`.
- [x] **My trainings**: gym and no-excuse cards, session page with set-by-set logging, rest timer, demo clips, "what changes next time".
- [x] **My meals**: week strip with arrows (this week / next week), meal boxes (3D box on each card, unboxing animation when opened), recipe page with grams, next week "Not planned yet" + Quick plan, weekly basket.
- [x] **My data**: `/data` (`apps/web/src/features/plan/DataPage.tsx`, `data/`): 3 KPIs with the steps and morning-weight logs, the journey (the planned path matched to the phases lived; tap a phase for its goal, rules and exit; the open one shows its week, weight change, the fatigue self-check and "goal reached"), weight / calories / steps charts with phase bands, hover and arrow keys, a table view, the decision log with reasons, date filters (presets or from/to) and CSV export. `showNumbers: false` hides the calories KPI and chart and takes the kcal out of the reasons.
- [x] **Ask the coach**: chat drawer, streaming (Server-Sent Events), errors, rate limit; each message becomes a context note. Model: the **Claude API**, called only from the API server (`ANTHROPIC_API_KEY` and `COACH_MODEL` in `.env`, default `claude-haiku-5-5`; never in the browser) with the official `@anthropic-ai/sdk`, streamed to the browser. Cap the cost: a per-user rate limit (e.g. 30 messages a day), a short system prompt with the user's context notes, prompt caching on it. The model only proposes context notes and changes; the engine validates them.
- [x] **`ui/` components** from the prototype (`apps/web/src/ui/`, one file each, tested in `ui.test.tsx`): `Button`, `Chip`, `Card`, `Dialog`, `Sheet`, `Tabs` / `TabPanel`, `WeekStrip`, `Field` / `Input`, `Toggle`, `Toast` (`ToastProvider` is mounted in `app/App.tsx`; `useToast()('Saved')`). Plus the choice controls in `controls.tsx`. Native `<dialog>` for Dialog and Sheet (focus trap, Escape, focus returns). My trainings, My meals, My data and the coach use them; crew and platform pages can import them instead of repeating Tailwind.
- [x] **PWA**: installable (manifest, icons, `vite-plugin-pwa` with our own `src/sw.ts`), and the workout, meals, a recipe and the shopping list readable offline: the app shell is precached, those API pages are served network-first from a cache (`src/pwa/cache-rules.ts` lists them; never the account, coach or progress), with an "offline" bar. Production builds only (no service worker in `vite dev`). Videos are not cached (the cue text stays). **Sign-out must call `clearOfflineData()`** (`src/pwa/register.ts`) so the next person on a shared device sees nothing. Crew adds web-push handlers in `src/sw.ts`.

## Watch out

- The engine owns every number. The coach chat and Claude can only propose; the engine validates.
- Friends never see weight, calories or health answers: check every `ActivityEvent` label.
- Don't commit the coach's PDF. The rules in `docs/product.md` are enough.
