# Quest Kit: Stepzero inside Claude (handoff for Goal 4)

**For Maxime.** This folder is the starting point of the claude pillar: what the product should feel like in Claude, the exact screens, and a working implementation you can run today. The idea in one sentence: **a Claude user runs their whole Stepzero journey from Claude** (see what is left today, log it, cook, train, cheer the crew, do the Carrefour shop), with our cards making it smooth and ours.

Nothing here is a mockup. Every screen in `screens/` is a real capture of the cards in `apps/mcp/`, on live API data.

## 1. See it in five minutes

```bash
pnpm install && pnpm dev:db
```
```bash
pnpm dev:api
```
```bash
pnpm dev:mcp
```
```bash
pnpm --filter @stepzero/mcp harness
```

Sign in on the website (`pnpm dev:web`, http://localhost:5173), copy your `sz_session` cookie, then open:

`http://localhost:5174/?token=<sz_session>&tool=get_today_plan&theme=dark&width=390`

The harness plays Claude's part through the real MCP Apps bridge: it calls the tool, renders the card, and prints what the card sends back (messages to Claude, links). Change `tool` to `get_workout`, `get_meals`, `get_meal` (with `args={"slot":"dinner"}`), `get_crew_board` or `get_shopping_list`; `theme` to `light`; `width` to `320`, `390` or `720`.

## 2. The five cards

| # | Card | Screens | Opens with | What the user does in it |
|---|---|---|---|---|
| 1 | **Today's Quests** (the front door) | `screens/01-*` | `get_today_plan` | sees what is logged and missing, the world and the route; logs weight and steps; opens a recipe or the training and comes back |
| 2 | **Training** | `screens/02-*` | `get_workout` | logs each set, rest and work countdowns, clip with slow motion, gym or no-excuse, finish and "next time" |
| 3 | **Today's Meal** | `screens/03-*` | `get_meals`, `get_meal` | picks a dish, reads grams and steps, cook mode, "I cooked it" |
| 4 | **Friends** | `screens/04-*` | `get_crew_board` | week ranking, today's board, activity, cheer; posts through a preview then "Publish to <group>" |
| 5 | **Stepzero × Carrefour** | `screens/05-*` | `get_shopping_list` | reviews the week's list by aisle, unticks what is at home, "Continue with Carrefour" |

`screens/00-five-cards-390.png` shows the family side by side; `screens/w320-*` is the 320 px pass.

**The Carrefour use case.** Stepzero knows the week's meals, so it knows the shopping list. The card hands the reviewed list to Claude; Claude uses the **Carrefour connector** (if the user connected it) to match products, show the basket and its total, and add to the cart once the user says yes. The user pays on Carrefour (Drive or delivery). Our card never writes to a cart and never pays.

## 3. Where the code is

- `apps/mcp/src/apps/`: one file per card (the tools and what they return), `kit.ts` (shared), `types.ts` (what each card receives), `kit.test.ts` (the rules, tested).
- `apps/mcp/views/`: `kit.ts` (the shell: bridge, refresh, navigation between cards), `ui.ts` (frame, pill, receipt, sprites), `cards/` (one view per card), `kit.css`, `assets/` (the pixels the cards use).
- `apps/mcp/harness/`: the local stand-in for Claude.
- `docs/mcp-apps.md`: the platform facts and the rules every card follows.

## 4. The rules that make it trustworthy (keep them)

1. **Opening only reads.** A card refreshes when it opens and writes only on a tap. Tested.
2. **"Not logged" is not 0**, and a planned value is never logged as a result.
3. **The engine owns every number.** A card shows and logs; changes go through `propose_changes`.
4. **Every tool also answers in text**, so the same journey works by talking.
5. **Friends never see weight or calories.** A post is published only with the exact previewed text and group, once.
6. **Carrefour is a handoff**, never an order or a payment.
7. **Pixel art is only images**: a world glyph, a thin frieze, 16 px icons, the athlete. Clips play once, after a write the server confirmed, and stay still with reduced motion.

## 5. What is left for you

State on 15 December 2026: the five cards are on `main`, tested with the local harness and the unit tests (`pnpm --filter @stepzero/mcp test`), **never seen in the real Claude app**.

**First, in this order**
- [ ] **Test in Claude itself** (web, desktop, phone) with the connector at a public https address (the `try-with-claude` workflow in GitHub Actions gives one). Fix what the real host shows: card sizes, fullscreen, the clips, the "send to Claude" buttons.
- [ ] **Carrefour end to end**: connect the Carrefour connector and run "do my Carrefour shop for this week" from the card and from plain text.
- [ ] **Exercise clips** in the real host (the clip origin is declared in the resource's CSP; the fallback text has not been tried).

**Then**
- [ ] **Progress** and **Weekly review** as cards. Their tools (`get_progress`, `get_week_review`) answer in text today.
- [ ] **Week plan** carousel (7 dinners, basket against the budget). Tools that exist: `get_meal_brief`, `set_week_meal_plan`, `get_week_meal_plan`.
- [ ] **Friends: world milestones**: the feed says "started a new phase of the plan" without the world, so the card cannot show "Nora reached Reverse Diet" with its glyph. Ask crew/plan for the world in the event, then use `assets/milestone/` and the world glyph.
- [ ] Full keyboard pass and a screen reader pass; try the "could not send to Claude" paths.
- [ ] Grocery aisles are guessed from the product name (the plan has no aisle field): ask plan for one if a heading is wrong.
- [ ] Record the demo for the evaluation.

**Good to know**
- `get_today_plan` and `get_shopping_list` keep their old text answers (the connector check in CI reads them: "Targets", and the list as JSON). The cards get their data in `structuredContent`, not in the text.
- The art packs behind the pixels are not in the repo; send for them if you need the masters.

## 6. The design source

- `da-annex.md`: the art direction, card by card (French).
- `brief-v2.md`: the original Quest Kit brief (the product intent, the platform facts, the Carrefour boundary).
- `pixels-readme.md`, `save-ack.json`, `athlete-day-complete.json`, `screens/pixels-control-sheet.png`: the UI pixel pack (glyphs, icons, the two clips and their timings).

The paths inside `da-annex.md` (`assets/…`, `reference/…`) point to the original art packs, which are not in the repo (large masters). What the cards use is in `apps/mcp/views/assets/`; the world art is in `apps/web/public/world-lab/`.
