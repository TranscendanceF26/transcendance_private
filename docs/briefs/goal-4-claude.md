# Goal 4 — The Claude experience (owner: maxime, starts after the build)

## Paste this to your Claude (or agent) to start

> You are helping me build the **claude** pillar of Stepzero, a ft_transcendence project: the MCP Apps cards that let a Claude user run the whole product from Claude. Read `CLAUDE.md`, `docs/product.md` (§2, §7, §7b), `docs/mcp-apps.md`, `docs/contracts.md` and this brief (`docs/briefs/goal-4-claude.md`) before doing anything. Only edit the paths my pillar owns (`apps/mcp/views/`, `apps/mcp/src/apps/`). Use the MCP tools and API that already exist; if a card needs a tool or endpoint that doesn't exist, ask its owner instead of writing it. Work on a branch named `claude/<topic>`, commit with Conventional Commits (`feat(claude): …`), and open a pull request; never push to `main`. Start with the next unchecked task in the backlog below and tell me your plan before writing code.

## Mission

If you use Stepzero, you live in Claude. You ask, Claude answers with a **Stepzero card**; you say "I don't like this", and Claude changes it. The product already works (Goals 1 to 3); your job is to make every important moment of it a great card inside Claude, on phone and desktop.

**Done when**: a Claude user runs a full week from Claude only (plans it, cooks, trains and logs every set, weighs in, shops on Carrefour, cheers a friend), on the Claude app on a phone and on desktop, with no visit to the website.

## When you start

After Goals 1 to 3 are merged and the product works end to end. Before that, no code: use the prototype (`docs/prototype/`) and Claude with the connector, write down every moment that feels slow or confusing, and sketch the cards.

## Modules

None new. You make the **MCP server** module (module of choice, platform's 2 points) the reason people remember Stepzero, and you're the best person to demo it at the evaluation.

## You own

`apps/mcp/views/` (the cards: HTML, CSS, TypeScript, built into one HTML file each) and `apps/mcp/src/apps/` (registering each card's tool and `ui://` resource).

## You use

- The MCP tools and the server from platform (`apps/mcp/src/server.ts`, OAuth, the build).
- The API and the engine from plan, the feed and friends from crew. Missing something? Ask its owner for the tool or endpoint (their paths, their PR).

## Backlog (in order)

**Start from `docs/quest-kit/README.md`**: five cards are already built (Today's Quests, Training, Today's Meal, Friends, Stepzero × Carrefour), with their screens and what is left. The list below is the original one.

- [ ] **Workout** (fullscreen): today's session, target per set, "last time", log reps and kg per set (app-only tool), rest timer, demo clip, finish screen with what changes next time; "this hurts" or "no machine" goes back to Claude.
- [ ] **Meal box** (inline, opens fullscreen): recipe photo, ingredients with grams, steps; cooked or skipped; "too much food" goes back to Claude.
- [ ] **Week plan** (inline carousel): 7 dinners, shared ingredients, basket against the budget; quick plan; "order on Carrefour" goes back to Claude with the cart. The tools behind it exist (plan): `get_meal_brief`, `set_week_meal_plan` (returns the meals and the cart, EAN × packs), `get_shopping_list` in `apps/mcp/src/tools/meals.ts`.
- [ ] **Progress** (inline): 7-day weight average, the phase journey, the last engine decision and why; log weight.
- [ ] **Weekly review** (inline): done and missed, pain, steps, money spent; "what should change next week?" goes back to Claude.
- [ ] **Crew** (inline): Today board, week ranking, cheer, post my workout to a group.
- [ ] Polish **Today** (built as the example) to match the others.
- [ ] Test every card in the Claude app on a phone and on desktop, light and dark; record the demo for the evaluation.

## Watch out

- The engine owns every number: a card shows and logs, never computes calories, grams or loads.
- Every tool also returns text that answers on its own (Claude reads it; clients without cards show it).
- Inline cards stay small (2 actions at most); the workout and the recipe open fullscreen.
- Follow Claude's theme (light and dark) with the host's style variables; the brand is the torn 0, the heavy numbers, the photos and the square corners.
- Friends' cards never show weight or calories.
