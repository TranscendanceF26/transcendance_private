# Goal 2 — The crew (owner: nael)

## Paste this to your Claude (or agent) to start

> You are helping me build the **crew** pillar of Stepzero, a ft_transcendence project. Read `CLAUDE.md`, `docs/product.md`, `docs/contracts.md` and this brief (`docs/briefs/goal-2-crew.md`) before doing anything. Only edit the paths my pillar owns (CLAUDE.md, section 1). The prototype in `docs/prototype/` is the spec for every screen and word (pages: welcome, My friends, Settings, the bell). Work on a branch named `social/<topic>`, commit with Conventional Commits (`feat(social): …`), and open a pull request; never push to `main`. Start with the next unchecked task in the backlog below and tell me your plan before writing code.

## Mission

Stepzero is something you do with friends. The crew pillar is **who you are and who you train with**: accounts, profiles, friends, groups with a feed of posts and automatic activity, and the notifications that create a positive competition.

**Done when**: two users sign up, become friends, join a group, post (text and photo), cheer and comment, see each other's automatic activity, and get notified, live.

**You are also the Tech Lead**: you guard the stack and the API conventions (`CLAUDE.md` section 2) and review every change to `packages/contracts/` and `docs/contracts.md`.

## Modules you deliver (5 points, +3 stretch)

| Module | Points | Where |
|---|---|---|
| Standard user management | Major, 2 | signup, login, profile, avatar, friends, online status |
| User interaction | Major, 2 | groups and feeds (a post is a message to a group), comments, profiles. Ask an evaluator early if group posts count as the "basic chat"; if not, add a plain text thread per group on the same tables |
| Notification system | Minor, 1 | bell, in-app list, push, preferences per type |
| Stretch: real-time WebSockets | Major, 2 | live feed, likes, comments, notifications |
| Stretch: OAuth 2.0 | Minor, 1 | log in with 42 |

## You own

`apps/api/src/social/`, `apps/api/src/auth/`, `apps/api/prisma/schema/social.prisma`, `apps/web/src/features/social/`.

## You provide to the others (docs/contracts.md)

- `CurrentUser`, the real `AuthGuard` and `@CurrentUserParam()`, replacing platform's dev guard. Web: `useCurrentUser()` (the hook lives in platform's `apps/web/src/app/session.ts`; you implement the endpoint it calls, `GET /api/me`).
- The `User` model in `social.prisma`. Others add their back-relation field on it (the one allowed exception).
- The Settings page shell, which renders every registered `SettingsSection`.
- A `UserDataProvider` for GDPR export and deletion of your tables.
- Your `FeatureRoutes` (welcome / login, My friends, Settings) for platform's app shell.

## You use (stub until merged)

- `ActivityEvent`s from plan (`activity.created`): until plan emits them, add a dev-only endpoint on your side that publishes fake events from the prototype's `FEED` data.
- The app shell and `docker compose` from platform: already on `main`. Your pages are placeholders in `apps/web/src/features/social/`; `User` is started in `social.prisma`; the dev guard (`apps/api/src/auth/dev-auth.guard.ts`) and `GET /api/me` (`apps/api/src/social/me.controller.ts`) are yours to replace with real login.

## Backlog (in order)

- [ ] **Accounts**: `User` and sessions in `social.prisma`; signup and login with email and password (argon2, salted), httpOnly session cookie, logout, rate limit on login; zod validation on both sides; the welcome / login screen from the prototype. Then swap platform's dev guard for the real `AuthGuard`.
- [ ] **Settings**: name, avatar upload (type and size checks, EXIF stripped, stored in a Docker volume), language, password change; render the other pillars' `SettingsSection`s.
- [ ] **Friends**: search by name, requests (send, accept, decline, cancel), list, remove, online status (heartbeat or WebSocket presence).
- [ ] **Groups and feed** (prototype: My friends): create a group, invite friends, a feed per group mixing posts (text, photo, "What I cooked", "My workout") and automatic activity; cheers, comments, nudges; filter All / Posts / Activity or one person; Today board and week ranking by adherence (never weight or calories).
- [ ] **Activity → feed**: subscribe to `activity.created`; misses are posted only if the user turned on "Share my missed targets".
- [ ] **Notifications**: table, bell with unread count, panel, preferences (done, miss, social, ranking), web push with VAPID keys from `.env`.
- [ ] Stretch: WebSockets gateway (live feed, likes, comments, notifications, presence).
- [ ] Stretch: OAuth 2.0 with 42.

## Watch out

- No one-to-one private messages: only groups.
- Friends never see weight, calories or health answers.
- Photos: strip EXIF (location) on the server before saving. Never trust the file extension.
- Concurrency: likes, cheers and friend requests must be safe when two people click at once (unique constraints, transactions).
