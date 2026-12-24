@AGENTS.md

# Digital Wedding Invitation Platform

Spec (single source of truth): [docs/PROJECT_PROMPT.md](docs/PROJECT_PROMPT.md). Decisions and deviations: [docs/DECISIONS.md](docs/DECISIONS.md).

## Current phase

**Phase 10 (Deployment): done, awaiting user test.** All build phases (Section 16 of the spec) are complete. Deployment steps: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md); CI: `.github/workflows/ci.yml`.

## Stack

- Next.js 16 (App Router, `cacheComponents` on), React 19, TypeScript strict
- Tailwind CSS 4 + shadcn/ui (radix-nova) for admin; hand-styled components for the guest page
- PostgreSQL + Prisma 7 (`prisma-client` generator, `@prisma/adapter-pg` driver adapter)
- Auth.js v5 (`next-auth@beta`, credentials) from Phase 2; argon2id hashing (`@node-rs/argon2`)
- Zod 4, Vitest, Playwright, ESLint 10 (flat config) + Prettier, Husky + lint-staged
- Node ≥ 22 (developed on Node 26)

## Folder layout

```
prisma/                 schema.prisma, migrations/, seed.ts
prisma.config.ts        Prisma CLI config (DB URLs, seed command)
scripts/                local-db.ts (embedded Postgres), generate-demo-images.ts, generate-demo-music.mts
src/app/                routes: (public)/i/[weddingCode] (+ opengraph-image), (admin)/admin/*,
                        (admin)/admin/preview/[id] (preview frame), (admin)/admin/print/[id] (attendee list), api/calendar, api/open, api/guests (template, parse), api/whatsapp/webhook, api/export, api/upload, uploads/
src/components/         invitation/ (guest page: view, envelope, music, sections, invitation.css), admin/ (guests/, send/, rsvps/, …), ui/ (shadcn)
src/generated/prisma/   generated Prisma client (git-ignored; `npm run db:generate`)
src/lib/                db.ts, codes.ts, password.ts, permissions.ts, time.ts, rate-limit.ts, result.ts, actions.ts,
                        auth/ (Auth.js config, session DAL, auth actions), weddings/ (setup-actions, media-actions,
                        timeline-actions, checklist), storage/ (local | s3 | supabase), media/ (sniff, sharp),
                        invitation/ (cached loaders, fallbacks, links), rsvp/ (rules, limits, submit action, dashboard numbers, admin queries/actions, export), activity-labels.ts, guests/ (labels, import rules, spreadsheet, queries, actions), messages/ (template values, send list, send actions), whatsapp/ (wa.me links, provider + Cloud API stub), bots.ts, i18n/ (guest UI strings), calendar.ts,
                        music/, users/, validation/, …
src/proxy.ts            optimistic /admin redirect (cookie presence only)
src/app/(admin)/admin/  (auth)/ login + password pages; (panel)/ signed-in shell, weddings/[id]/*, users, account
src/messages/           en.json, si.json, ta.json (guest-page UI strings; keep keys identical)
src/themes/             one file per invitation theme + registry (index.ts)
.uploads/               local-storage uploads (git-ignored; LOCAL_UPLOAD_DIR), served at /uploads/*
public/demo/            seed placeholder photos (generated, committed)
public/music/           built-in placeholder tracks (committed; replace before going live, see README there)
tests/unit, tests/e2e   Vitest and Playwright
docs/                   spec, DECISIONS.md, DEPLOYMENT.md
.github/workflows/       ci.yml (check job + build/E2E job with PostgreSQL)
```

## Commands

| Task                        | Command                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------- |
| Start local DB (no Docker)  | `npm run db:local` (keep running) — or `docker compose up -d`                                        |
| Dev server                  | `npm run dev` → http://localhost:3000                                                                |
| Build / start               | `npm run build` / `npm start`                                                                        |
| Type check                  | `npm run typecheck`                                                                                  |
| Lint / fix                  | `npm run lint` / `npm run lint:fix`                                                                  |
| Format                      | `npm run format`                                                                                     |
| Unit tests                  | `npm test` (watch: `npm run test:watch`)                                                             |
| E2E tests                   | `npm run test:e2e` (needs DB running + seeded; first time: `npx playwright install chromium`)        |
| All checks                  | `npm run check` (typecheck + lint + unit tests)                                                      |
| New migration               | `npm run db:migrate -- --name <name>`                                                                |
| Apply migrations (prod)     | `npm run db:deploy`                                                                                  |
| Seed                        | `npm run db:seed` (idempotent; rebuilds demo wedding `demo2027`; `SEED_DEMO_WEDDING=false` skips it) |
| Reset DB                    | `npm run db:reset`                                                                                   |
| Regenerate placeholder MP3s | `npm run demo:music`                                                                                 |
| Regenerate Prisma client    | `npm run db:generate`                                                                                |

## Conventions

- TypeScript strict; no `any` (lint error) unless disabled on that line with a reason.
- Import the Prisma client only via `@/lib/db` in app code (it is `server-only`). Enums/types: `@/generated/prisma/enums`, `@/generated/prisma/client`.
- Store all times in UTC; enter/display in `Asia/Colombo` (`Wedding.timezone`).
- Validate every input on the server with Zod; share schemas from `src/lib/validation`.
- Every admin server action/route: logged in → member of the wedding → role allows it. Never rely on the UI.
  Pages: `requireUser` / `requireWeddingPage(id, action)` / `requireGlobalPage`. Actions: wrap in `runAction`, then `assertWedding(id, action)` / `assertGlobal`. Rules live in `src/lib/permissions.ts`.
- With Cache Components, anything reading the session must sit under `<Suspense>` (or a `loading.tsx`). After admin mutations call `revalidatePath("/admin", "layout")`.
- Login is rate-limited (5 / 15 min per IP + email, in memory). Each E2E run signs in each demo account once, so after ~5 runs restart `npm run dev` (or wait) before running again.
- Demo accounts (dev seed): admin@example.com (Super Admin), couple@example.com (Wedding Admin), viewer@example.com (Viewer); all use `SEED_ADMIN_PASSWORD`.
- Wedding setup saves go through `saveSection` in `src/lib/weddings/setup-actions.ts` (permission, conflict check, `touchWedding`, activity log). After any wedding mutation call `afterWeddingChange(id)`.
- Uploads: `requestUpload` → browser PUT → finalize action; never send file bytes through a server action. Delete files only via `deleteFilesIfUnused`.
- Every page under a wedding (and every setup tab) needs its own `loading.tsx`. Read the clock in a server render only after `await io()`.
- Guest page: wrap per-language text in `<L v={…}>` (all languages render, CSS shows one); build texts with `makeTranslator(wedding.langs)`. Client islands take pre-rendered `<L>` nodes or use `useText`. Styles live in `components/invitation/invitation.css`, scoped under `.inv`, colours only via theme CSS variables.
- The public wedding loader is cached per code (`getInviteWedding`); anything that changes what guests see must call `afterWeddingChange(id)`.
- RSVP checks live in `src/lib/rsvp/rules.ts` (shared by the form and the server); the client imports limits from `rsvp/limits.ts`, never zod schemas. E2E fixtures use `tests/e2e/db.ts` (plain SQL; one guest per test).
- Guest list state (search, filters, sort, page) lives in the URL and is queried on the server (`lib/guests/queries.ts`). Saves that need a confirmation return `{ saved: false, warnings }`, and the UI resends with `confirmed: true`. Guests are soft-deleted (`deletedAt`): always filter `deletedAt: null`.
- Security headers (CSP, frame rules, Permissions-Policy, HSTS) live in `next.config.ts`; a new outside source (maps, storage, fonts) must be added to the CSP there. Only `/admin/preview/*` may be framed.
- Viewers never receive phone numbers: pass `{ contact: canEdit }` to `listGuests` / `listRsvps` and keep it out of any new query a Viewer can reach.
- Error pages: `app/not-found.tsx`, `app/global-error.tsx`, `i/[weddingCode]/error.tsx`, `(panel)/error.tsx`. Every new page should pass `tests/e2e/a11y.spec.ts` (axe, WCAG 2.1 AA); add it to the list there.
- RSVP dashboard numbers come from the pure `summarizeRsvps` (`lib/rsvp/dashboard.ts`; unit-tested). `Guest.repliedAt` and `Guest.rsvpStatus` are copies of the reply: update them whenever a reply changes. Charts use the `--viz-*` colours in globals.css.
- Messages are composed on the server (`lib/messages/send.ts`) and logged in `MessageLog`; undo sets `undoneAt`, never deletes. Database times are UTC: in raw SQL use `now() AT TIME ZONE 'UTC'`.
- Results from actions: `{ ok: true, data } | { ok: false, error }`.
- Secrets only in `.env.local`; update `.env.example` (with a comment) when adding a variable.
- Guest/wedding codes come from `src/lib/codes.ts` (crypto random); never sequential.
- Per-language DB JSON uses `Lang` keys: `{ EN, SI, TA }`.
- Keep components small; the guest page must stay light (≤ ~200 KB JS gz) and respect `prefers-reduced-motion`.
- Visual design is original; do not copy the reference site.
- Record non-obvious choices in `docs/DECISIONS.md`.
