# Stepzero in Claude: MCP Apps

**Idea**: the people who use Stepzero (us, our developer friends, anyone with a Claude subscription) already live in Claude. So Claude becomes the main place to use Stepzero day to day: you ask, Claude answers with **Stepzero cards** (our brand, our numbers), and you say "I don't like this" in plain words instead of looking for a button. The web app stays: it's required by the subject, and it's the home for sign-up, settings, friends and the charts.

## What MCP Apps are (December 2026)

- The first official extension of MCP, launched in Claude on 26 January 2026. A tool can point to a `ui://` HTML resource; Claude renders it **inside the conversation** in a sandboxed iframe, and the tool's text result stays as the fallback for clients without apps.
- Available in Claude on **web, desktop and mobile** (iOS and Android render it in a native WebView), and in Cowork. Testing works with a **custom connector** (the URL of our `/mcp`); the public directory listing is optional, for later.
- Display modes: **inline** (a card in the chat, height fits the content, kept short) and **fullscreen** (a side panel on web and desktop). The card asks for fullscreen after a click: `app.requestDisplayMode({ mode: 'fullscreen' })`.
- What a card can do (package `@modelcontextprotocol/ext-apps`):
  - `app.callServerTool(...)`: call our server directly, no approval prompt (e.g. log a set, log steps). Tools with `_meta.ui.visibility: ['app']` are **hidden from the model** and only the card can call them.
  - `app.sendMessage(...)`: write a message as the user, to hand the conversation back to Claude ("Swap my dinner"). Claude asks the user first, or puts it in the message box.
  - `app.updateModelContext(...)`: tell Claude what happened in the card without a message ("logged 8,450 steps").
  - `app.openLink(...)`, `app.downloadFile(...)`, theming from the host (`applyDocumentTheme`, `applyHostStyleVariables`, `applyHostFonts`).
- Images, video, fonts: allowed only from origins listed in `_meta.ui.csp.resourceDomains` on the resource (e.g. our own domain for recipe photos and exercise clips).
- The same server works in ChatGPT and other MCP Apps hosts (shared SDK).

## Already working (`apps/mcp`): the Quest Kit

Five cards, one family: the athlete's field kit. One view bundle (`ui://stepzero/kit.html`) draws the card named in the tool result, so a card can open another one without a model turn (Today's quests → a recipe → back).

| Card | Opens with | In the card | Hands back to Claude |
|---|---|---|---|
| **Today's Quests** | `get_today_plan` | what is logged and what is missing, the world and the route, today's plan; log weight (`log_weight`) and steps (`log_steps`); open a recipe or the training | "Why this plan?" |
| **Training** | `get_workout` | exercises, targets, last time, cue and clip (slow motion), log each set (`log_set`), rest and work countdowns (display only), finish (`finish_workout`), gym or no-excuse | "Ask Claude to adapt" |
| **Today's Meal** | `get_meals`, `get_meal` | the day's dishes; a recipe with the engine's grams and the steps, cook mode; "I cooked it" (`mark_meal`) | "Change this meal" |
| **Friends** | `get_crew_board` | a group's week ranking, today's board, activity, cheer; a post in two steps (`prepare_crew_post` shows a draft, `publish_crew_post` publishes exactly that text to that group, once, within 10 minutes) | none |
| **Stepzero × Carrefour** | `get_shopping_list` | the week's products by aisle, untick what is at home, copy the list | "Continue with Carrefour": Claude takes the reviewed list (`prepare_grocery_handoff`) to the Carrefour connector, which owns the store, prices, stock, basket and checkout |

What holds for all five:
- **Opening only reads.** A card refreshes when it opens (an old card in the transcript shows today's truth) and writes only on a tap. "Not logged" is never shown as 0, and a planned value is never logged.
- **Every tool answers in text too**, so Claude and hosts without cards can do the same things.
- **The look**: host theme (light and dark), square corners, tabular numbers, one accent per card; pixel art only as images (a world glyph, a thin frieze, a 16 px icon, the athlete). The save tick and the "day complete" fist pump play once, only after a write the server confirmed in this card, and stay still with reduced motion.
- **Friends never show weight or calories**; the Carrefour card never adds to a cart and never pays.

View code: `apps/mcp/views/` (`kit.ts` the shell, `ui.ts` the shared pieces, `cards/`, `assets/`); registration: `apps/mcp/src/apps/`. Vite builds it into one self-contained HTML file.

**Look at the cards without Claude**: start the API and `pnpm dev:mcp`, then `pnpm --filter @stepzero/mcp harness` and open `http://localhost:5174/?token=<your sz_session cookie>&tool=get_today_plan&theme=dark&width=390`. The harness plays Claude's part through the real MCP Apps bridge and prints what the card sent (messages, links).

Not built yet from the first list: **Progress** and **Weekly review** as cards (their tools answer in text), and the week plan carousel.

## Rules for every card

1. **The engine owns the numbers.** Cards show and log; Claude proposes through `propose_changes`; the engine accepts or refuses with a reason.
2. **Every tool also returns text** that answers the question on its own (Claude reads it; clients without apps show it).
3. **Small inline, big fullscreen**: an inline card has at most 2 actions and a few numbers; the workout and the recipe open fullscreen.
4. **Writes the user makes by tapping** (log a set, log steps) are app-only tools; **anything that needs judgement** goes back to Claude with `sendMessage`.
5. **Theme from the host**, brand from the logo, the numbers' type, the food photos and the square corners. 44 px tap targets, works at 320 px wide, skeleton while loading.
6. **No health data leaves the card**: friends' cards never show weight or calories.

## What it needs

- A public **HTTPS** address for `/mcp` (a server for the demo; `cloudflared tunnel` to test from a laptop).
- **OAuth** sign-in on the connector (platform backlog), so each user's Claude acts as that user.
- The **photos and clips** served from our domain, listed in the resource's CSP.
- For users without Claude: the web app does everything, plus the free quick plan.

## Who builds it

**Goal 4, Maxime**, once Goals 1 to 3 are merged and the product works end to end (`docs/briefs/goal-4-claude.md`). They own the cards: `apps/mcp/views/` and `apps/mcp/src/apps/`. Until then, platform keeps those paths and builds the MCP tools in plain text, with Today as the only card.

## Sources

- Claude: [Interactive connectors and MCP Apps](https://claude.com/resources/articles/interactive-tools-in-claude), [Building MCP Apps](https://claude.com/docs/connectors/building/mcp-apps/getting-started.md), [design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines.md), [display modes](https://claude.com/docs/connectors/building/mcp-apps/display-modes.md), [send messages](https://claude.com/docs/connectors/building/mcp-apps/send-messages.md)
- MCP: [MCP Apps announcement](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/), [build guide](https://modelcontextprotocol.io/extensions/apps/build), [SDK reference](https://apps.extensions.modelcontextprotocol.io/api/documents/Overview.html)
