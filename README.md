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
| `apps/mcp` | MCP server for Claude, `/mcp`, and the cards shown in Claude (MCP Apps) | `views/`, `src/apps/`: claude · the rest: platform |
| `packages/engine` | coaching rules, pure TypeScript | plan |
| `packages/contracts` | shared interfaces and zod schemas | platform (changes approved by all) |
| `infra/`, `docker-compose.yml`, `.github/` | nginx with TLS, Docker, CI | platform |

## Credits

Exercise clips (`apps/web/public/video/`, details in `apps/web/public/video/CREDITS.md`):

- `dumbbell-lateral-raise`, `hammer-curl`, `hip-thrust`, `leg-press-feet-low`, `lying-leg-curl` and `triceps-pushdown`: real footage from the [wger exercise database](https://wger.de), author "Goulart", licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Cropped to 9 s, resized to 960x540, audio removed.
- `leg-extension`: exercise video by [Your Move](https://ymove.app/exercise-api), a free clip used under their terms (credit line required).
- The other clips are AI-generated for this project or come from our prototype.

The final README (modules, points, contributions per person) is written at the end by the platform owner.
