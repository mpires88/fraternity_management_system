# Chapter Portal

A multi-tenant web app for running a fraternity chapter and its related bodies
(housing corporation, advisory board): member roster, requirements and dues
tracking, notifications, polls, documents and signing, recruitment, budgets,
reimbursements, housing and issues.

**Stack:** Next.js 16 (App Router) · React 19 · Supabase (Postgres, auth,
storage, row-level security) · Tailwind CSS v4 + shadcn/ui · TypeScript ·
Biome · Vitest · Playwright.

## Where to look

| Document | What it is |
|---|---|
| [`docs/PLAN.md`](docs/PLAN.md) | The active implementation plan and progress ledger. Read before changing anything. |
| [`docs/DEV.md`](docs/DEV.md) | Environment runbook: database, test users, schema-change recipe. |
| [`docs/SPEC.md`](docs/SPEC.md) | Long-term product vision (not the build order). |
| [`CLAUDE.md`](CLAUDE.md) | Architecture rules and conventions. |

## Getting started

You need Node 24 and a `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (see
`docs/DEV.md`).

```bash
npm install
npm run dev
```

The app runs at http://localhost:3000; sign in at `/login`.

## Commands

| Command | What it does |
|---|---|
| `npm run check` | Biome + typecheck + unit tests. Must pass before a task is done; CI runs it on every pull request. |
| `npm run check:full` | `check` plus a production build. |
| `npm run test:rls` | Row-level-security persona suite. Runs against the local Docker database (`.env.local`). |
| `npm run types:db` | Regenerate `lib/supabase/types.ts` after a schema change. |

## Architecture in one paragraph

Tenancy is `parent_organizations → organizations → groups → group_memberships`,
and every feature hangs off `group_id`. Code is layered
`actions/ → lib/ (pure logic) → dal/ (database only)`; pages and components
never query the database directly. Security is enforced in Postgres by
`auth.uid()`-based row-level security, with actions asserting permissions
app-side for friendly errors.

## Production environment variables

Beyond the three Supabase variables: `CRON_SECRET` (the reminders cron returns
503 without it), `RESEND_API_KEY`, `NEXT_PUBLIC_APP_URL`, `APP_TIME_ZONE`
(default `America/New_York`), and the optional Sentry variables.
