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

## Already working (`apps/mcp`)

`get_today_plan` is an MCP App: Claude calls it for "what's my workout today?" and shows the **Today** card (targets, workout with sets × reps × load, meals with grams), with:
- **Log steps** (calls `log_steps`, an app-only tool, then `updateModelContext`);
- **Start Lower 2** and **Change something** (hand back to Claude with `sendMessage`).

It follows Claude's theme (light and dark) and keeps the brand where it counts: the torn 0, heavy uppercase numbers, square corners, uppercase grey labels. View code: `apps/mcp/views/`; registration: `apps/mcp/src/apps/today.ts`. Each view is built by Vite into one self-contained HTML file.

## The cards to build

| Card | Mode | Shows | Actions in the card | Hands back to Claude |
|---|---|---|---|---|
| **Today** (done) | inline | targets, workout, meals | log steps, log weight | start workout, change something |
| **Workout** | fullscreen | exercises, target per set, last time, demo clip | log reps and kg per set, rest timer, finish | "this hurts", "no machine", swap |
| **Meal box** | inline → fullscreen | recipe photo, ingredients with grams, steps | mark cooked, skipped | "I hate coriander", "too much food" |
| **Week plan** | inline (carousel of 7 dinners) | dinners, shared ingredients, basket vs budget | quick plan (free, no AI) | "plan my week", "order on Carrefour" |
| **Progress** | inline | weight trend (7-day average), phase journey, last engine decision | log weight | "am I on track?" |
| **Weekly review** | inline | done / missed, pain, steps, money spent | none | "what should change next week?" |
| **Crew** (crew pillar) | inline | Today board, week ranking | cheer, nudge, post my workout | none |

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

## Ownership (proposal, to agree)

`apps/mcp` is platform's. To keep everyone independent, the cards for a pillar could live with that pillar: `apps/mcp/views/plan/` and `apps/mcp/src/apps/plan/` for plan, `.../social/` for crew; platform keeps the server, auth and the build. This changes CLAUDE.md section 1, so it needs a PR the three agree on.

## Sources

- Claude: [Interactive connectors and MCP Apps](https://claude.com/resources/articles/interactive-tools-in-claude), [Building MCP Apps](https://claude.com/docs/connectors/building/mcp-apps/getting-started.md), [design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines.md), [display modes](https://claude.com/docs/connectors/building/mcp-apps/display-modes.md), [send messages](https://claude.com/docs/connectors/building/mcp-apps/send-messages.md)
- MCP: [MCP Apps announcement](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/), [build guide](https://modelcontextprotocol.io/extensions/apps/build), [SDK reference](https://apps.extensions.modelcontextprotocol.io/api/documents/Overview.html)
