# Goal 4 — The Claude experience (owner: maxime, starts after the build)

## Paste this to your Claude (or agent) to start

> You are helping me build the **claude** pillar of Stepzero, a ft_transcendence project: the MCP Apps cards that let a Claude user run the whole product from Claude. Read `CLAUDE.md`, `docs/product.md` (§2, §7, §7b), `docs/mcp-apps.md`, `docs/contracts.md` and this brief (`docs/briefs/goal-4-claude.md`) before doing anything. Only edit the paths my pillar owns (`apps/mcp/views/`, `apps/mcp/src/apps/`). Use the MCP tools and API that already exist; if a card needs a tool or endpoint that doesn't exist, ask its owner instead of writing it. Work on a branch named `claude/<topic>`, commit with Conventional Commits (`feat(claude): …`), and open a pull request; never push to `main`. Start with the next unchecked task in the backlog below and tell me your plan before writing code.

## Mission

If you use Stepzero, you live in Claude. You ask, Claude answers with a **Stepzero card**; you say "I don't like this", and Claude changes it. The product already works (Goals 1 to 3); your job is to make every important moment of it a great card inside Claude, on phone and desktop.

**Done when**: a Claude user runs a full week from Claude only (plans it, cooks, trains and logs every set, weighs in, shops on Carrefour, cheers a friend), on the Claude app on a phone and on desktop, with no visit to the website.

## Where things stand

The product works end to end, and **the first cards are already built and on `main`**: the Quest Kit (Today's Quests, Training, Today's Meal, Friends, Stepzero × Carrefour). They run against the real API, with tests and real screen captures. **Start from `docs/quest-kit/README.md`**: how to run them in five minutes, the screens, the rules to keep, and what is left. Since then Maxime added the Progress, Weekly review and Week plan cards and tested the Carrefour flow (#122 to #133): eight cards in Claude.

## Modules

None new. You make the **MCP server** module (module of choice, platform's 2 points) the reason people remember Stepzero, and you're the best person to demo it at the evaluation.

## You own

`apps/mcp/views/` (the cards: HTML, CSS, TypeScript, built into one HTML file each) and `apps/mcp/src/apps/` (registering each card's tool and `ui://` resource).

## You use

- The MCP tools and the server from platform (`apps/mcp/src/server.ts`, OAuth, the build).
- The API and the engine from plan, the feed and friends from crew. Missing something? Ask its owner for the tool or endpoint (their paths, their PR).

## Backlog (in order)

Already built (`docs/quest-kit/`): Today's Quests, Training (the workout), Today's Meal (the meal box), Friends (the crew board, with posts), and the Carrefour supply run. One view bundle, `apps/mcp/views/kit.ts`, draws every card; each card has its tools in `apps/mcp/src/apps/`.

- [ ] **Test every card in the real Claude app**, on a phone and on desktop, light and dark. In progress: fixes to Quests, Friends, Training and the recipe (#129 to #133). Needs Stepzero at a public https address (the `try-with-claude` workflow gives one). Fix what the real host shows: sizes, fullscreen, the video clips, the "send to Claude" buttons.
- [x] **Carrefour, end to end** (tested with the Week plan card, #128): connect the Carrefour connector and run "do my Carrefour shop for this week" from the card and from plain text. The card only hands the list over; Carrefour does the store, the basket and the payment.
- [x] **Progress** (inline, #122, #123; the tool `show_progress`): 7-day weight average, the phase journey, the last engine decision and why; log weight. The tool `get_progress` exists and answers in text.
- [x] **Weekly review** (inline, #126): done and missed, pain, steps, money spent; "what should change next week?" goes back to Claude. The tool `get_week_review` exists and answers in text.
- [x] **Week plan** (inline carousel, #128): 7 dinners, shared ingredients, basket against the budget; "order on Carrefour" goes back to Claude. Tools that exist: `get_meal_brief`, `set_week_meal_plan`, `get_week_meal_plan`.
- [ ] **Friends: world milestones** ("Nora reached Reverse Diet", with the world glyph): the feed only says "started a new phase of the plan". Ask crew or plan to put the world in the event first.
- [ ] Keyboard and screen-reader pass on all cards; check the "could not send to Claude" messages.
- [ ] Record the demo for the evaluation.

## Watch out

- The engine owns every number: a card shows and logs, never computes calories, grams or loads.
- Every tool also returns text that answers on its own (Claude reads it; clients without cards show it).
- Inline cards stay small (2 actions at most); the workout and the recipe open fullscreen.
- Follow Claude's theme (light and dark) with the host's style variables; the brand is the torn 0, the heavy numbers, the photos and the square corners.
- Friends' cards never show weight or calories.
