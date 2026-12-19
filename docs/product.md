# CLAUDE.md — Stepzero (ft_transcendence project)

> Working name: **Stepzero** (placeholder: refers to daily *steps* and to reaching your "step zero", the body you feel good in, from where you keep progressing).
> Team: 4 students at 42 (3 build the product, the 4th builds the Claude experience after). This file is the shared context for the team and for any AI assistant working on the repo. Keep it up to date when a decision changes.

---

## 1. The problem

People who work a lot don't eat well and don't train consistently:

- They eat the same things every day, or buy fast food, because planning and cooking takes energy they don't have.
- When they train, they don't always do what they were supposed to do. When they travel, visit family or lose access to their gym, they stop completely.
- Daily targets (10k steps, calories) are missed and nobody adjusts the plan, so there is no progression.

**Stepzero removes every decision.** The user never has to think about what to eat, how much, what to buy, what to lift, or whether to add weight. A "brain" (coaching rules + AI) decides, adapts every day from the user's data and feedback, and the user just follows.

## 2. The product in one screen

Four tabs (bottom bar on mobile, top-left on desktop), each with a **week strip Mon→Sun opened on today**:

| Tab | What the user sees | What the user does |
|---|---|---|
| **My data** | Only what tells the user where they are in the program: 3 KPIs (steps today + what's left for the weekly average, morning weight, calories and macros), the **journey** (Pre-prep → Fat loss → Reverse diet → Step Zero → Lean bulk → Reset: tap a phase to see its goal, rules and exit criterion; the current one shows progress, next check and the fatigue self-check), then weight (7-day average), calories (±200 steps) and steps charts with phase bands | Logs steps (every day) and morning weight. Ticks fatigue signals. That's it. |
| **My meals** | One branded **box** per meal of the day (1, 2 or 3 meals depending on onboarding). Clicking a box opens it (3D box, flaps open, ingredient packets with their grams pop out) and shows a HelloFresh-style recipe card: plated hero, "in your box" ingredients with grams, utensils, nutrition, allergens, illustrated steps | Weighs each ingredient on a kitchen scale: **grams are pre-calculated** to hit today's calories (always), with protein as close as the recipe allows. Follows the steps. |
| **My trainings** | Two cards: **Gym workout** and **No-excuse workout** (home, zero equipment) | Opens a Notion-style page: exercises, sets × reps, load, rest, effort (RIR). **Logs what really happened**, set by set: target shown on each row (e.g. 8–10 × 30 kg), the user types the reps and kg actually done and ticks (an empty row ticked = done as planned; ticking starts the rest timer; "+ Add a set" for extra sets). Rows under target are flagged; "last time" is shown under each exercise; finishing shows what changes next session (load up / same load / aim for more reps). Taps an exercise picture to watch a **short demo clip** (no need to search the internet). No-excuse = time-based intervals with a built-in timer and the demo of the current exercise. |
| **My friends** | **Groups** (like a WhatsApp group: "42 Crew", "Gym bros", "+ New group"). Each group has a **feed** mixing two things: **posts** written by members (text + their own photo, "What I cooked" with the recipe photo, "My workout" with stats and best set) and **automatic activity** posted by the app ("Léa finished Upper 2", "Karim hit the step target 5 days in a row", and, only for people who opt in, "Yanis followed 0 of 3 meals yesterday"). Side column: Today board per member (avatar, online, workout, steps, meals, streak), week ranking by adherence (never weight or calories), notification settings | Posts to the group, likes, comments, 💪 cheers a finished workout, **nudges** a friend who missed a target, filters the feed (All / Posts / Activity, or one person). Gets **notifications** (bell in the header + phone push): friends' workouts, missed targets of friends who share them, likes/comments/new posts, weekly ranking. "Share my missed targets" is a per-user switch (off = friends only see what you did). The goal is a positive competition between friends. No one-to-one private messages. |

Every workout and every recipe has an **AI chat** ("Ask the coach" drawer) ("I skipped because my knee hurt", "my gym has no hack squat", "I hate coriander", "too much food"). Each message becomes **context** that changes the next workouts / meals.

Plus:

- **Use with Claude**: a short install page only (connector URL to copy, steps for the Claude app, Claude Code command, JSON for other clients, a few example questions). No tool list, no demo: the questions are asked in Claude, not in our app.
- **Claude integration (MCP server)**: the user can manage everything from Claude ("what's my workout today?", "what do I cook tonight?", "am I progressing?", "order my weekly meal plan on Carrefour").
- **Weekly basket**: the week's meals are planned to **share ingredients** (batch cooking, restaurant-style mise en place) so the shopping list is short and cheap, and stays under the user's weekly budget.

## 2b. Design system (from the coach's program)

- Dark only: ground `#0b0b0b`, surfaces `#151515` / `#1e1e1e` / `#2a2a2a`, ink `#f3f3f1`, muted `#9a9a96`. Light paper `#ecebe8` only for the gym card. Food is the **only colour** in the app.
- Film grain overlay (SVG `feTurbulence`) on title bands; radial grey light top-right.
- Titles and numbers: **Archivo expanded 900, uppercase** (`font-stretch:125%`). Text: Inter 300–400. Small uppercase grey labels.
- Square corners, 1px white-ish borders, grey "remark" boxes (bold label left, text right) like the program's callouts.
- Each page: grainy title band with a huge outlined word behind (TRAIN, EAT, DATA, CREW).
- **Logo**: the **torn 0**: a heavy zero that tears to the right in horizontal streaks (the "fluid" effect of the coach's *Système Fluide* mark). It replaced the STEPZERO wordmark everywhere (too long in the app); the name "Stepzero" is only written as plain text (legal footer, store listing, emails), never locked up next to the 0. Two cuts: **detailed** (fine streaks, 64px and up: welcome screen, plan page) and **bold** (fewer, thicker streaks, below 64px: header at 30px, footer, favicon, app icon, meal box). Ink or black only, never coloured, never mirrored. Files in `docs/brand/` (`stepzero-zero.svg`, `stepzero-zero-small.svg`, `stepzero-icon.svg`; SVG, `currentColor`), logo sheet in `brand/index.html`, generator scripts `make_logo.py` / `make_zero_small.py` (numpy, then potrace). In the prototypes: inline sprite `#lg-o` (viewBox 0 0 784 669) and `#lg-os` (viewBox 0 0 805 609).
- **AI-generated media** (no filming, no stock photos):
  - *Recipe photos*: one image per recipe, generated from a prompt built from the recipe itself (name, subtitle, ingredients and grams, fixed style: overhead, charcoal plate, black slate, grain, 1:1, no text). The picture must show **that** recipe (bolognese = penne bolognese). Generated once when a recipe is added, reviewed by a human, stored with the recipe. Team notes mode on a recipe page shows the exact prompt. Tested with **fal.ai `fal-ai/flux-pro/v1.1-ultra`** (`raw: true`, 1:1, about €0.06 per image): the 8 prototype photos are in `docs/prototype/img/` (prompts follow the pattern "Overhead food photograph of <recipe> with <ingredients>, one home-cooked portion on a matte charcoal ceramic plate. Black slate table, soft light from the top right, deep shadows, realistic, appetising, overhead shot on a 50mm lens, no text, no hands, no logo."). The review step matters: e.g. the dal photo shows whole lentils instead of split red ones. Backend: call fal from a job when a recipe is created, never from the browser (the key stays on the server).
  - *Exercise clips*: 5–8 s muted loops, 16:9, same AI avatar and black studio for every exercise, side view, 2 reps at the program's tempo. A teammate checks the form before publishing (AI video can show wrong technique: never publish unchecked). Tested with **fal.ai `fal-ai/kling-video/v2.5-turbo/pro/text-to-video`** (5 s, 16:9, about €0.35 a clip): `docs/prototype/video/` has push-ups (good on the first try) and a split squat. The first split-squat attempt was wrong (filmed from behind, a wide squat); the second, with an explicit profile view and foot positions, is a clean split squat, but the back foot is on the floor instead of the bench and the shorts carry a sports brand logo. So: describe the camera angle and each foot, add "no logos" to the prompt, review every clip, and expect 1–3 attempts per exercise (budget ~€40 for 40 exercises). Ship WebM (VP9) + MP4 (H.264) at 960 px, muted, looping: ~100–400 KB per clip. For a consistent athlete across clips, a next step is image-to-video from one reference photo of the same avatar. The prototype's stand-in shows what each clip must make clear: tempo label ("Lower, 3 s" / "Drive up"), rep counter, start position ghosted, working muscle highlighted, 3 cues. Every demo screen (clip or stand-in) also carries, at no generation cost: an arrow with start/end markers showing where to move, "breathe in / out" per phase, the cue of the current phase lit up, a slow-motion button, start and end frames, "feel it in" (the target muscle) and the most common mistake ("Avoid").

## 3. The brain: coaching rules

Source: the coach's paid program ("Rentrer dans le Système Fluide"). **The coach has authorised us to use it in this project** (get it in writing for the repo, e.g. a short email in `docs/`). We implement the *rules* below; the app's visual style follows the program's (see §2b). Don't commit the PDF itself to a public repo.

### 3.1 Priorities
1. **Environment and energy expenditure** (biggest return): daily steps + sleep. Sleep is non-negotiable.
2. **Nutrition**: total calories first, then macros. Confirmed by the coach: the daily calorie total is the goal for food; macros are an optimisation. Every meal the app sizes hits its calories; protein is best effort (a low-protein recipe is flagged, not refused).
3. **Training**: matters once 1 and 2 are in place. Rule #1 of training: the user must *like* the program, otherwise adherence drops.

### 3.2 Steps (daily activity)
- Find the **practical step cap**: the highest weekly total the user can sustain with perfect adherence, given their schedule. Increase progressively.
- Recommended range 12,000–20,000/day; more is not always better (sleep, digestion).
- The target is a **weekly average**: a 2k day can be compensated by a 15k day. The app recomputes "steps needed per remaining day this week".

### 3.3 Macros
- Protein: **1.6–2.2 g/kg** bodyweight.
- Fat: **~1 g/kg**.
- Carbs: **the rest** of the calories.
- Fibre: **15 g per 1,000 kcal**.
- **Every calorie change is ±200 kcal, applied to carbs only (±50 g)**. Protein and fat stay stable.

### 3.4 Phases (the "calorie journey")
Decisions are taken on the **trend** of the daily morning weigh-in (same conditions every morning), never on one value. Wait **72 h (3–5 days)** after any change before judging.

| Phase | Goal | Weight going down | Weight stagnating (~72h) | Special signals | Exit when |
|---|---|---|---|---|---|
| **A. Pre-prep** | Find the *optimised maintenance* (highest kcal without gaining) | do nothing | **+200 kcal** | — | weight starts going up → go back one step = optimised maintenance |
| **B1. Deficit, descending** | Lose fat | do nothing | **−200 kcal** | fatigue, food obsession, performance drop | fatigue signals too strong and/or stagnation despite lower kcal |
| **B2. Deficit, climbing back** (if body composition not yet reached) | Lose fat | do nothing | **+200 kcal** | — | back to optimised maintenance → restart B1 |
| **C. Reverse diet** | Close the deficit. Most delicate phase: zero deviation | **+200 kcal** | do nothing | critical, track precisely | weight no longer trending down = optimised maintenance = **STEP ZERO** reached |
| **D. Lean bulk** | Build muscle | **+200 kcal** | keep | deficit fatigue → +200 kcal | start at **+5–10 %** of maintenance; stop when fat reaches personal tolerance (4–8 months) |
| **E. Reset** | Remove the fat gained in D | — | — | — | deficit + reverse diet, **4–6 weeks** |

Long term: alternate D and E. Consistency beats perfection. Going over calories one day is fine: totals are weekly, compensate on the next days. The engine does it every night: the days left this week are re-sized from what was logged (cooked meals, and what was eaten instead of skipped ones). Holidays: diet break, resume after.

**Mapping onboarding goals to phases** (our product decision, to make it mainstream), then the guide's long term:
- "Lose fat" / "Get fit and healthy" → A then B, then C → Step Zero, then the D/E cycle.
- "Build muscle" (already lean) → A then the D/E cycle.
- "I don't know" / beginner → A, then Step Zero first (the guide's FAQ: reach a body you feel good in), then the D/E cycle.
- From Step Zero, the user starts the cycle ("I'm ready to build" on My data: lean bulk at maintenance + 5 %). After a reset, its reverse diet leads straight to the next lean bulk (the guide's "cycle optimal": alternate lean bulks and resets). After an eating-disorder answer there is no cycle: Step Zero stays.

### 3.5 Training
- Three variables: **volume** (sets per muscle per week), **intensity** (effort), **frequency** (spread over the week).
- Each muscle group is classified by the user's priorities:
  - Maintenance: **3–5 sets/week**
  - Moderate development: **6–12 sets/week**
  - Absolute priority: **12+ sets/week**
  - Start at the **low end** of each range. Not everything can be "priority" (recovery).
- Intra-session: **5–15 reps**, **0–2 RIR** (reps in reserve). Rest: **isolation 1 min 30–2 min, compound 3–5 min**.
- Typical splits from the guide: Upper/Lower × 2 (4 days), sometimes 5 days (Lower 3).
- **Progression (our implementation)**: double progression. When all sets reach the top of the rep range at ≤2 RIR → +2.5 kg (upper) / +5 kg (lower) next time, back to the bottom of the range. Missed sessions don't advance progression.

### 3.6 No-excuse program (home, zero equipment)
- Must be **hard**: it exists so the user keeps or improves their shape when away from the gym, not to "do something".
- **Time-based** (work/rest intervals) instead of sets × reps, with harder variants (archer push-ups, pike push-ups, Bulgarian split squats on a chair, single-leg glute bridges…).
- Mirrors the gym session of the day (upper day → upper no-excuse).
- Progression: +5 s work or a harder variant when the user reports it was easy.

## 4. Onboarding questions (build the initial context)

1. **Goal**: lose fat / build muscle / get fit and healthy / not sure.
2. **Body**: sex, age, height, weight. (BMR estimate: Mifflin-St Jeor; × activity factor from steps → TDEE start.)
3. **Daily life**: average steps (yesterday + usual), job type (desk / standing / physical), sleep hours.
4. **Training**: experience, days available (which weekdays), session length, gym access (full / basic / none), home equipment, **pain or injuries**, muscle priorities (max 3).
5. **Food**: meals per day (1/2/3), diet (omnivore / pescatarian / vegetarian / vegan / halal), allergies, dislikes, cooking time per day, batch cooking OK?
6. **Budget & shopping**: weekly food budget (€), store (Carrefour drive / delivery), household size.
7. **Health check & consent**: 18+, medical conditions, **history of eating disorders** (if yes → the same program as everyone, after a clear message that Stepzero is not medical advice, a recommendation to see a professional, and a box to tick: "I understand, and I choose to follow the program"), explicit consent to process health data (GDPR art. 9).

After onboarding the context keeps growing through the AI chats and daily logs.

## 5. Adaptation engine (daily loop)

Inputs: morning weight, steps, workout logs (sets done, reps, RIR), meal adherence, chat context notes.

Every night (or on each log):
1. Compute 7-day weight average and 72 h trend.
2. Apply the phase table (§3.4) → maybe ±200 kcal (carbs ±50 g). Write a **decision log entry with the reason** (shown in My data).
3. Recompute tomorrow's meals: grams per ingredient (see §6).
4. Recompute tomorrow's workout: progression (§3.5), substitutions from context (injury, missing machine, dislikes), reschedule missed sessions.
5. Steps: recompute "needed per remaining day" to hit the weekly cap.

**Rules first, LLM second.** The deterministic engine owns the numbers (kcal, grams, loads). The LLM reads the chat, extracts structured context notes (`{type: injury, area: lower_back, avoid: [spinal_extension]}`), proposes substitutions, and explains decisions. The engine validates everything the LLM proposes (no calorie floor violation, no exercise that hits an injured area).

## 6. Meals and the weekly basket

**With Claude (the main flow): real recipes with real Carrefour products.** The user asks their Claude to plan the week:
1. Claude calls our `get_meal_brief`: the calories and protein of every meal (the engine's), diet, allergies, dislikes, cooking time, budget, store, recent dishes, ratings, feedback.
2. Claude writes the recipes and finds every ingredient with the Carrefour connector's `search_products` (EAN, label, packaging text, price).
3. Claude calls our `set_week_meal_plan` with the products, the recipes (one portion each, every item marked protein, carb or fixed) and which recipe goes where.
4. The engine checks it: nutrition per 100 g from **Open Food Facts by EAN** (Carrefour shows none), or from the pack as read by Claude when Open Food Facts has nothing (only if the kcal matches the macros); diet, allergies (Claude's and Open Food Facts'), dislikes, cooking time, pack size from the packaging text. Then it **sizes every meal to its calories** (`portion()`), checks the **budget**, saves the week and answers with the grams and the **cart: EAN × packs**. A problem comes back with what to fix.
5. Claude shows the plan and, once the user agrees, adds the cart with Carrefour's `add_to_cart`.

Products are cached in the `ingredients` table (keyed by EAN), so Open Food Facts is asked once per product. Recipes are stored with their items, so the nightly re-sizing needs no Claude.

**Without Claude (fallback): recipes are generated** (`packages/engine/src/generator.ts`, catalog in `catalog.ts`) from a catalog of 47 real Carrefour products (Market Paris Saint-Marcel, EAN, price and packaging as the shop shows them, nutrition from Open Food Facts or a generic table for fresh produce). Like a meal kit's weekly menu, but each user gets dishes made for them:
- The team writes **recipe templates** (a dish shape with slots: bowl, pasta, curry, stir-fry, traybake, fajitas, chili, shakshuka, warm salad, pesto pasta; 3 breakfasts). Each slot lists the ingredients that fit it; names and steps are written with the slots ("Add the {protein}: {protein.cook}").
- **Products carry tags**: kind (protein, carb, veg…), animal (meat, pork, poultry, fish, shellfish, egg, dairy, or plant), allergens, EAN, pack size and price, how to cook it.
- The generator fills every template with every product the user can eat (diet, allergies, dislikes, cooking time): ~580 dishes for an omnivore from 24 templates. A dish's id is its template and choices (`bowl:chicken+rice+broccoli`), so the same dish is stored once and shared.
- **Ranking for the user**: protein close to the meal's target, cost against their budget, bigger plates for the same calories when losing fat, their ratings (1 star = never again), and a weekly rotation so the menu changes every week.
- **The weekly menu** (24 dishes, at most 3 per template and 3 per protein) is what the user browses; **swap** changes the protein or side of any dish (like HelloCustom); **rate** a dish after cooking it.
- **The week the engine picks** when the user doesn't (the box is filled for you): 7 dinners, greedy on the ranking + fewest new ingredients, never the same template two days running, a template or a protein at most twice a week; lunch = yesterday's dinner; 3 meals a day adds two alternating breakfasts. Over budget: re-planned with cost weighing more, or refused with a reason.
- Photos: one per template and main protein ("bowl with chicken"), generated once and reviewed (`recipe_media`), not one per combination.

**Grams per ingredient** (`portion()`): calories first (the coach), macros second.
- Each ingredient of a dish has a role: protein source, carb source, or fixed (vegetables, oil, sauce).
- Meal targets = day target × meal share (1 meal: 100 %; 2 meals: 45/55 %; 3 meals: 25/35/40 %). Protein split evenly.
- Protein sources aim at the meal's protein, carb sources fill the remaining kcal; then both are scaled together until the meal is within 3 % of its kcal. Round to 5 g (1 g under 30 g). A low-protein dish still hits its calories and shows its protein gap.

**Weeks are planned on demand.** Only the current week exists by default. Next week stays empty ("Not planned yet") until the user plans it, so an unplanned week costs no tokens. The user can:
- ask their Claude ("Plan my Stepzero meals for next week"): the flow above;
- or pick dinners from the generated menu in the app, or press **Quick plan**: the engine picks the week (above), no LLM, free.

Either way the engine sets the grams and recalculates them every night until the meal is cooked: Claude writes the recipe, never the numbers. In the meals page, arrows move between this week and next week (past weeks are out of the prototype; plans open one week ahead).

## 7. Claude integration (MCP server)

Our backend exposes a remote **MCP server** (`https://<domain>/mcp`, streamable HTTP). Users add it as a **custom connector** in Claude (Settings → Connectors) or with `claude mcp add --transport http stepzero <url>`; they sign in through **OAuth** (no token to copy). The tools below are internal: the user never sees this list. Tools:

| Tool | Purpose |
|---|---|
| `get_today_plan` | targets (kcal, protein, steps), today's workouts and meals |
| `get_workout(date, type: gym\|no_excuse)` | full session (exercises, sets, reps, load, rest) |
| `get_meal(date, slot)` | recipe with gram-calculated ingredients |
| `get_week_meal_plan(week)` | 7-day plan |
| `get_meal_brief(week)` | what Claude needs to plan the meals: kcal and protein per meal, diet, allergies, dislikes, time, budget, store, recent dishes, ratings, feedback, how to fill `set_week_meal_plan` |
| `get_shopping_list(week)` | the week's products with EAN, packaging, packs to buy and price, against the **user's weekly budget** and store |
| `log_steps(date, steps)` / `log_weight(date, kg)` | daily logs |
| `mark_meal(date, slot, eaten, reason)` / `skip_workout(id, reason)` | what really happened; sets are logged in the Workout card |
| `get_progress(from, to)` | KPIs, weight and its 7-day trend, steps, calories target vs eaten, workouts, the phase journey, the engine's decisions with reasons |
| `add_context_note(text)` | same effect as the in-app AI chat |
| `get_week_review(week)` | what happened: workouts done/missed, pain and notes, skipped meals and why, hunger notes, weight trend, steps, money spent |
| `list_recipes(filters)` | the recipe library (max time, diet, exclusions), with cost per portion |
| `set_week_meal_plan(week, products, recipes, days)` | save the week Claude planned with Carrefour products; the engine checks the products (Open Food Facts), sizes the grams, checks the budget, and returns the meals and the cart (EAN × packs) or the problems to fix |
| `propose_changes(from, changes[])` | exercise swaps, set/rep changes, calorie or portion changes; the engine validates each one and returns applied / refused + reason |

**MCP Apps**: the tools that show something return a Stepzero card rendered inside Claude (Today, Workout, Meal box, Week plan, Progress, Weekly review, Crew), so day-to-day use happens in Claude. Plan, rules and what's built: `docs/mcp-apps.md`.

**Carrefour**: we do **not** integrate Carrefour ourselves (our server can't call it; only the user's Claude can). The user's Claude has the Carrefour connector: it finds products with `search_products` (EAN, label, packaging, price; **no nutrition**, which is why the engine reads Open Food Facts), sends them to our `set_week_meal_plan`, then adds the cart we return with `add_to_cart` and gives the user the cart link: the user only pays. Avoid `search_multiple_products` for browsing: its widget mirrors the list into the cart.

### 7b. Cost model: the user's Claude does the thinking

Goal: Stepzero pays (almost) no AI cost. Split every job into **maths** (our engine, free) and **judgement** (the user's own Claude, through the MCP connector, on their Claude subscription):

| Job | Who | When |
|---|---|---|
| Grams in every meal | engine | every night, from weight trend, steps, what was eaten |
| Sets, reps, loads | engine (double progression, deload) | after each workout |
| Daily step target | engine | every night |
| Next week's meals | user's Claude (or the free quick plan) | when asked |
| Weekly review: what went wrong, what to change | user's Claude | when asked (Sunday notification: "Review your week in Claude") |
| Groceries | user's Claude + Carrefour connector | when asked |

Rules:
- **Claude proposes, the engine decides.** Everything Claude sends (`set_week_meal_plan`, `propose_changes`) goes through the same validation as the in-app chat: calorie floor (never under BMR), no exercise that loads an injured area, budget. Refusals come back with a reason Claude can explain to the user.
- **Auto-updating grams needs no AI.** It's the §5 loop: targets follow the weight trend, `portion()` rescales protein and carb ingredients. Don't spend tokens on it.
- **Each user brings their own Claude.** A user connects their own account to our MCP server (OAuth); their usage counts against their own plan's limits. We must not run a shared subscription behind our backend for everyone: that's what the API is for, and it breaks consumer plan terms. Users without a Claude account still get everything that is maths, plus the quick plan.
- **The LLM module uses the Claude API.** The in-app "Ask the coach" chat (streaming) calls the Claude API from our backend with the team's key (`ANTHROPIC_API_KEY`, server side only; default model `claude-haiku-5-5`), behind a per-user rate limit and with prompt caching. It's the only AI cost we pay.

## 8. Subject compliance (Transcendence v1.3)

### Mandatory part

| Requirement | How we meet it | Status |
|---|---|---|
| Web app with frontend, backend, database | React front, Node backend, PostgreSQL | plan |
| Git: commits from all 3, clear messages, fair split | feature branches + PR reviews | process |
| Docker, single command | `docker compose up --build` (front, api, mcp, db, nginx) | plan |
| Latest Chrome, **no console warnings/errors** | check in CI with Playwright | plan |
| **Privacy Policy + Terms of Service**, real content, linked in footer | written in prototype (health data, AI, Carrefour, not medical advice) | ✅ in prototype |
| **Multi-user, concurrent, no race conditions** | per-user data, DB transactions for logs, optimistic locking on plan regeneration; live sync between a user's devices | plan |
| Responsive, accessible front, CSS framework | Tailwind; mobile-first (the app is used in the kitchen and at the gym) | plan |
| `.env` ignored + `.env.example` | yes | plan |
| Clear DB schema and relations | see §10 | draft |
| Email + password signup/login, hashed + salted | argon2/bcrypt | plan |
| Validation front **and** back | zod schemas shared | plan |
| HTTPS everywhere | nginx TLS in front | plan |
| README with roles, modules, contributions… | at the end | todo |

### Modules: target 16 points (+ stretch), 14 required

| Module | Type | Pts | Where it lives in the product |
|---|---|---|---|
| Frameworks frontend + backend | Major | 2 | whole app |
| LLM system interface (streaming, errors, rate limit) | Major | 2 | AI chat on workouts & meals |
| Standard user management (profile, avatar, friends, online status) | Major | 2 | Settings + My friends |
| **User interaction** (chat, profiles, friends) | Major | 2 | group feeds: a post is a message sent to a group (text + photo), with comments; profiles and friends. Confirm with an evaluator early that group posts count as the "basic chat"; if not, add a plain text-only group thread (same tables) |
| Advanced analytics dashboard (charts, real-time, export, date filters) | Major | 2 | My data |
| **Module of choice: MCP server + Claude/Carrefour flow** | Major | 2 | §7, needs justification in README |
| Public API (API key, rate limiting, docs, ≥5 endpoints) | Major | 2 | the API the MCP server and the app use |
| ORM | Minor | 1 | Prisma |
| GDPR (export, deletion with confirmation, emails) | Minor | 1 | health data → essential |
| PWA (installable, offline) | Minor | 1 | recipe and workout readable offline in the gym/kitchen |
| Notification system | Minor | 1 | bell + push: friends' workouts, missed targets (opt-in), likes/comments, weekly ranking, "log your steps", "new week plan ready", friend requests |
| **Total core** | | **18** | margin of 4 points |
| *Stretch:* Real-time WebSockets | Major | 2 | live likes/comments on the feed, phone↔desktop sync, streaming |
| *Stretch:* OAuth 2.0 (42 / Google) | Minor | 1 | login |
| *Stretch:* Gamification (streaks, badges, XP) | Minor | 1 | "Step Zero" progression |
| *Stretch:* i18n (EN/FR/ES) | Minor | 1 | |
| *Stretch:* Custom design system (≥10 components) | Minor | 1 | §2b, the prototype is its start |

Do **not** claim "Recommendation system using machine learning": our engine is rules + LLM, not ML. Claim it only if we really train a model (e.g. recipe recommendations from ratings).

The **My friends** page gives the app its real multi-user dimension (friends see targets hit and streaks, never weight or calories).

## 9. Stack (fixed in `CLAUDE.md`, section 2)

- Front: React + Vite + TypeScript + Tailwind, PWA plugin, Recharts for charts.
- Back: NestJS + TypeScript, Prisma (multi-file schema, one file per pillar), PostgreSQL 16.
- AI: judgement runs in the user's own Claude through the MCP server (§7b). Only the in-app coach chat calls a model from our backend: the Claude API (streaming, per-user rate limit, prompt caching).
- MCP: official TypeScript MCP SDK, separate container, calls the public API with the user's token.
- Infra: docker compose (nginx TLS, front, api, mcp, db), seed script.

## 10. Data model (draft)

`users` (id, email, password_hash, created_at) · `profiles` (user_id, sex, birth_year, height_cm, goal, diet, meals_per_day, weekly_budget_eur, store, household, step_cap) · `context_notes` (user_id, source: onboarding|chat_workout|chat_meal|mcp, type, payload jsonb, active) · `daily_logs` (user_id, date, weight_kg, steps, kcal_adherence) · `phases` (user_id, phase, started_at, ended_at) · `nutrition_targets` (user_id, valid_from, kcal, protein_g, fat_g, carbs_g, reason) · `engine_decisions` (user_id, date, kind, before, after, reason) · `exercises` (id, name, muscle, equipment, compound bool, home bool) · `workout_templates` / `workouts` (user_id, date, type gym|no_excuse, status) · `workout_sets` (workout_id, exercise_id, order, reps_target, load_kg, rest_s, rir, done, reps_done) · `ingredients` (id, name, kcal/protein/fat/carbs per 100 g, pack_g, est_price) · `recipes`, `recipe_ingredients` (role, base_g) · `meals` (user_id, date, slot, recipe_id, kcal_target) · `meal_ingredients` (meal_id, ingredient_id, grams) · `chat_messages` (user_id, thread: workout|meal, ref_id, role, content) · `oauth_clients` / `oauth_tokens` (MCP connector) · `exercise_videos` (exercise_id, url, duration) · `friendships` · `groups` / `group_members` · `posts` (group_id, user_id, kind: user|auto, body, photo_url, recipe_id, workout_id, created_at) · `post_likes` · `post_comments` (post_id, user_id, body) · `cheers` / `nudges` · `notification_prefs` (user_id, done, miss, social, rank, share_miss) · `set_logs` (workout_id, exercise_id, set_no, reps_target, load_target, reps_done, load_done, done_at) · `recipe_media` (recipe_id, prompt, url, reviewed_by) · `notifications`.

## 11. Team roles: 4 people, one pillar each, in two phases

Full plan (shared doc): https://claude.ai/artifact/8BEjqHqRQuSmbtWcYtoYjy. Rules: `CLAUDE.md`; seams: `docs/contracts.md`; one brief per person with a prompt to paste into Claude: `docs/briefs/`. Each person owns a pillar end to end (screens, backend module, tables, tests).

| Login | Role | Goal | Modules |
|---|---|---|---|
| hugo | Product Owner + Developer | **The plan**: onboarding, engine (targets, grams, progression, steps, nightly loop), My trainings, My meals, My data, in-app coach chat, `ui/` components | LLM interface, analytics dashboard, PWA (5) |
| nael | Tech Lead + Developer | **The crew**: accounts, settings, friends, groups and feed, notifications | User management, user interaction, notifications (5), stretch WebSockets, OAuth |
| ajlidi (Adam) | Project Manager + Developer | **The platform and Claude**: docker/nginx/CI, Prisma schema, public API, MCP server, GDPR | Public API, MCP server, ORM, GDPR (6) |
| maxime (joins after the build) | Claude experience | **The Claude experience**: every important screen as an MCP Apps card inside Claude (`docs/mcp-apps.md`) | none new: makes the MCP module stand out |

Frameworks (2) come with any code: 18 planned for 14 required. The three builders do all of it; the fourth starts once the product is finished. **Everyone works alone**: no shared tasks, each pillar moves at its own pace. Own folders (`plan/`, `social/`, `platform/`, front and back), nobody edits another's. Contracts are this file (§3–6 rules, §7 tools, §10 tables), changed only by PR. A seeded dev user until login lands; stubs with the prototype's sample data at every seam, swapped when the other pillar merges. Merge to `main` when CI passes.

## 12. Safety & legal (non-negotiable)

- Not medical advice; shown in onboarding, Terms, and near calorie targets.
- 18+ only. Eating-disorder answer → the same program as everyone (product decision, December 2026): a clear message (not medical advice, see a professional) and a tick box to confirm, nothing hidden and no different phases.
- Calorie floor: never below the BMR estimate; the LLM can never override the engine on numbers.
- Health data = special category (GDPR art. 9): explicit consent, export, deletion, minimal retention, no selling, no ads.
- Coach's program: used with the coach's permission (keep the written OK in `docs/`). Don't publish the PDF.
- Friends never see weight, calories or health answers. Missed targets are shared only if the user turns on "Share my missed targets". Uploaded photos: strip EXIF (location) on the server.
- Carrefour / Claude: third parties, governed by their own terms; we never handle payment.

## 13. The prototype

`docs/prototype/index.html` (single file, no build): the full user experience, clickable, with fake data. Use it to agree on the UX **before** writing code. Click **Team notes** in the header to see which module each part of the screen covers.

Iterate on it first, then derive tickets from it.

**Onboarding prototype**: `docs/prototype/onboarding.html`. The sign-up survey, modelled on HelloFresh's flow (one question per screen, photo cards, 3D icon tiles, thumbs up/down, "good to know" boxes, a 4-stage progress bar, a fixed Back · Next bar) in our dark style. 17 questions across About you / Training / Food / Your plan, then a "building your plan" screen and a results page: daily targets (Mifflin-St Jeor × activity from steps and job, protein 1.8–2 g/kg, fat 1 g/kg), the phase journey, the training week (split from the number of days), the first week of dinners (filtered by diet, allergies, disliked proteins and dinner styles; liked styles first; paired when batch cooking) and the estimated basket against the budget. An eating-disorder "yes" hides every calorie number and removes the deficit. Answers persist in localStorage (`szob-`). Images: fal.ai FLUX 1.1 Pro Ultra photos and FLUX dev 3D clay icons in `img/onboarding/`. Both prototype files have their images embedded; the separate files are in `docs/prototype/img/` and `video/`.

## 14. Open questions

- Final product name.
- Vegetarian/vegan recipe set, and how many recipes for v1 (proposal: 25).
- Price data for the basket: static estimates per pack (v1) vs. Carrefour lookups through Claude only.
- Do we keep 1/2/3 meals only, or allow snacks?
- Exercise clips: keep text-to-video (Kling 2.5 Turbo Pro) or move to image-to-video with one fixed avatar for consistency?
