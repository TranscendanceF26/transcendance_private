# Stepzero

ft_transcendence project: a fitness and meal app that decides what you eat, how much, and what you lift, then adapts every night.

## Run it

```bash
cp .env.example .env && docker compose up --build
```

Open https://localhost:8443 (self-signed certificate: accept it once). Mails sent in dev: http://localhost:8025. Development with hot reload: `CLAUDE.md`, section 2b.

## Start here

- `CLAUDE.md`: the rules for everyone and every AI agent (who owns what, stack, Git, definition of done).
- `docs/briefs/`: one brief per person, each with a prompt to paste into Claude.
- `docs/contracts.md`: the seams between the three pillars.
- `docs/product.md`: the product and the coaching rules.
- `docs/prototype/index.html`: the clickable prototype, the spec for every screen (download it and open it in a browser).

## Layout

| Path | What | Pillar |
|---|---|---|
| `apps/web` | React + Vite + Tailwind app | `features/plan`, `ui/`: plan · `features/social`: crew · the rest: platform |
| `apps/api` | NestJS + Prisma API, `/api` | `src/plan`: plan · `src/social`, `src/auth`: crew · the rest: platform |
| `apps/mcp` | MCP server for Claude, `/mcp`, and the five Quest Kit cards shown in Claude (MCP Apps): `docs/quest-kit/` | `views/`, `src/apps/`: claude · the rest: platform |
| `packages/engine` | coaching rules, pure TypeScript | plan |
| `packages/contracts` | shared interfaces and zod schemas | platform (changes approved by all) |
| `infra/`, `docker-compose.yml`, `.github/` | nginx with TLS, Docker, CI | platform |

## Platform: Claude, the public API, data and HTTPS

**Use Stepzero in Claude (MCP server, our module of choice).** Stepzero does the maths for free (grams, loads, step targets); anything that needs judgement, such as planning next week's meals or reviewing the week, runs in the user's own Claude, on their own subscription, through our MCP server at `/mcp`. Claude proposes, the engine checks every number before saving (`docs/product.md`, §7 and §7b). The app's "Use with Claude" page (`/claude`) gives the connector address and the steps for the Claude app, Claude Code and other clients.

In Claude, the tools that show something open **Stepzero cards** (MCP Apps): Today's Quests (weight, steps, what is left), Training (log every set), Today's Meal (recipe, "I cooked it"), Friends (ranking, posts) and the Carrefour supply run (the week's list, handed to the Carrefour connector). Every tool also answers in text. How they work, how to look at them without Claude, and what is left: `docs/quest-kit/README.md`.

- Sign-in follows the MCP authorization spec: OAuth 2.1 with PKCE and dynamic client registration, served by the API (`/api/oauth/*`, metadata at `/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource/mcp`). The person signs in with their Stepzero account and allows access; every tool then acts as them. Connected apps are listed and disconnected on the same page.
- Tools: `get_today_plan` (shown as a card in Claude), `get_workout`, `get_meal`, `get_week_meal_plan`, `get_meal_brief`, `get_shopping_list`, `list_recipes`, `set_week_meal_plan`, `propose_changes`, `get_week_review`, `get_progress`, `log_steps`, `log_weight`, `mark_meal`, `skip_workout`, `add_context_note`.
- Claude Code on this computer: `claude mcp add --transport http stepzero https://localhost:8443/mcp`, then `/mcp` to sign in. The stack's certificate is self-signed: trust it with `docker compose cp nginx:/etc/nginx/certs/cert.pem stepzero.pem` and start Claude Code with `NODE_EXTRA_CA_CERTS=stepzero.pem claude`. The Claude app connects from the internet, so it needs Stepzero at a public https address: the `try-with-claude` workflow (Actions, Run workflow) starts the stack on a GitHub runner behind a temporary public address (a Cloudflare quick tunnel, or localhost.run when Cloudflare refuses), demo mode off, for 5 to 60 minutes, and gives the connector address in its summary.

**Public API** at `/api/v1`, documented at https://localhost:8443/api/docs (OpenAPI 3.1: `/api/v1/openapi.json`).

- Keys are created and revoked in Settings, API keys; shown once, stored as a SHA-256 hash. Send one as `Authorization: Bearer <key>` or `X-API-Key: <key>`.
- 60 requests a minute per key (`PUBLIC_API_RATE_LIMIT`), with `RateLimit-*` headers and `429` + `Retry-After` past it.
- Endpoints: `GET today`, `meals`, `meal-brief`, `shopping-list`, `recipes`, `week-review`, `progress`; `PUT steps/{date}`, `weight/{date}`; `POST notes`; `DELETE key` (revokes the key that calls it).

**ORM.** Prisma with one schema file per pillar (`apps/api/prisma/schema/`), SQL migrations (`apps/api/prisma/migrations/`) applied when the API starts, and a seed with a dev user who has a full plan. CI fails when the schema and the migrations disagree.

**GDPR.** Settings, Your data: download everything the account holds as one JSON file, or delete the account after typing DELETE; both send a confirmation email (Mailpit in dev). Each pillar exports and erases its own data (`UserDataProvider`); the deletion also removes the files kept on disk (avatar, post photos). The Privacy Policy and Terms of Service are linked in the footer.

**What CI proves on every pull request** (`.github/workflows/ci.yml`): typecheck, unit tests, the build, migrations against Postgres, the API with the public API and its rate limit; then, from a clean checkout, `docker compose up --build` and, over HTTPS through nginx: every service answers, HTTP redirects to HTTPS, the official MCP SDK client signs a new person in through OAuth (discovery, dynamic registration, PKCE, consent) and, as them, reads today's plan, plans next week's meals with shop products and gets the shopping list, a GDPR export and deletion arrive as two emails in Mailpit, and Chromium opens every page with no console warning or error.

## Credits

Exercise clips (`apps/web/public/video/`, details in `apps/web/public/video/CREDITS.md`):

- 13 clips are U.S. Marine Corps ([DVIDS](https://www.dvidshub.net)) and U.S. Army (H2F) exercise demos: works of the U.S. government, public domain. The appearance of U.S. Department of Defense (DoD) visual information does not imply or constitute DoD endorsement.
- `dumbbell-lateral-raise`, `hammer-curl`, `hip-thrust`, `leg-press-feet-low`, `lying-leg-curl`, `triceps-pushdown`, `neutral-lat-pulldown`, `cable-row`, `neutral-grip-pull-up`, `single-leg-calf-raise`, `seated-leg-curl`, `standing-calf-raise`, `seated-calf-raise`, `cable-lateral-raise`, `overhead-triceps-extension`, `chest-supported-row`, `reverse-fly`, `pec-deck`, `hack-squat`, `dumbbell-bench-press` and `decline-chest-press-machine`: real footage from the [wger exercise database](https://wger.de), author "Goulart", licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Cropped to 9 s, resized to 960x540, audio removed.
- `leg-extension`: exercise video by [Your Move](https://ymove.app/exercise-api), a free clip used under their terms (credit line required).
- The other clips come from our prototype or are still AI-generated.

The final README (modules, points, contributions per person) is written at the end by the platform owner.
