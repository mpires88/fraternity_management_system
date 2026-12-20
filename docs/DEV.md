# Dev environment runbook

How to run, verify, and change this app locally. Read this once at the start of every
implementation session. PLAN.md §0 defines the session protocol; this file defines the
environment it runs in.

## The stack at a glance

- **App:** `npm run dev` → http://localhost:3000. Login page is `/login`.
  URL shape after login: `/[parent]/[org]/[group]/<feature>`. Verify as the test
  personas in the **test tenant**: `/test-national/test-chapter/chapter/dashboard`
  (also `/housing-corp/...` and `/alumni/...`). The real chapter lives at
  `/sigma-nu/epsilon-theta/{chapter,snhc,alumni}` — real people, don't test there.
- **Database:** a **hosted** Supabase dev project, ref `grojoxrglzkxpenizmax`, linked
  via the CLI (`supabase/.temp/project-ref`) and targeted by `.env.local`. There is
  **no local Docker database in use** — `supabase/config.toml` exists for CLI tooling,
  and `supabase db push` / `npm run types:db` both operate on the linked project.
- **`.env.local`** (gitignored, required): `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Sentry vars optional
  in dev.

### ⚠ Check the database is alive at the start of every session

Free-tier Supabase projects are **paused after ~1 week of inactivity** and their DNS
stops resolving. If `fetch failed` / connection errors appear, don't debug the app —
first verify `curl https://grojoxrglzkxpenizmax.supabase.co/auth/v1/health` responds
(any HTTP status, even 401, means it's up; DNS failure means paused). Only the owner
can restore it, at https://supabase.com/dashboard/project/grojoxrglzkxpenizmax —
stop and ask.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server on :3000 |
| `npm run check` | Biome lint/format + tsgo typecheck + Vitest — the finish line for every task |
| `npm run check:full` | `check` + production build |
| `npm run test:watch` | Vitest in watch mode |
| `npm run types:db` | Regenerate `lib/supabase/types.ts` from the **linked** project |

## Schema change recipe (exact sequence, no substitutions)

1. Create `supabase/migrations/<YYYYMMDDNNNNNN>_descriptive_name.sql` — copy the
   numbering style of the existing files (date prefix + counter). Never edit a
   migration that has already been pushed; always add a new file.
2. `supabase db push`
3. `npm run types:db`
4. Regenerate the reference: `supabase db dump --schema public` →
   `supabase/schema-reference.sql`, then restore the header comment at the top of
   that file explaining it is a reference, not a migration.
5. `npm run check` (and commit the migration + types + reference together with the
   feature code).

Never hand-edit `lib/supabase/types.ts` — it is generated output.

## Test users & real data (verified 2026-07-06)

**The dev database contains the REAL chapter roster** — ~100 auth users with real
`@mit.edu` emails and ~400 group memberships, imported by the `scripts/import-*`
scripts. It is not synthetic data. Two hard rules follow:

- **Never trigger emails to roster addresses.** Password resets, invites, and (later)
  notification digests in dev must only target test personas or the owner's own
  address — real brothers must not receive mail from a dev session.
- Treat roster rows as read-only fixtures: verify agai**Logins — the test tenant (PLAN 17.7).** Dev and prod are one database, so the
`@test.com` personas live in their own tenant, **Test National → Test Chapter**,
and must never hold a membership in a real chapter (their password is public).
`scripts/seed-dev.ts` builds it idempotently (`npx tsx --env-file=.env.local
scripts/seed-dev.ts`; re-running only fills gaps). Groups: `chapter` (primary),
`housing-corp` (oversees the chapter), `alumni` (supports it); every module is on;
a Test House with Rooms 101/102. All passwords `password123`:

| Login | What it is |
|---|---|
| `officer@test.com` | full access in the chapter and the alumni group; Room 101 |
| `member@test.com` | plain (limited) chapter member — sees own data only; Room 102 |
| `admin@test.com` | full access in the chapter and the housing corp (overseer) — **password changed by the owner on 2026-12-19; no longer `password123`** |
| `outsider@test.com` | valid login, no membership anywhere — must see nothing |

None of them is a platform admin. `scripts/seed-features.ts` adds sample feature
data (requirements, budgets, housing…) to the test chapter; e2e specs target
`/test-national/test-chapter/chapter`.

 above idempotently — against this database it must NOT create a
second org or touch roster data.

## Verifying in the running app

- "Done" means the accept criterion was exercised in the browser, not that
  `npm run check` passed. Drive the actual flow.
- Find the live URL slugs in Studio (`parent_organizations`, `organizations`,
  `groups` tables) rather than guessing.
- **RLS verification is not UI verification.** To prove a member can't touch other
  people's rows, act as that member (second browser profile / incognito logged in as
  the plain member) or hit the REST API with that user's JWT. Hidden buttons prove
  nothing.

## Email flows (task 0.4, Phase 3)

The hosted project uses Supabase's built-in mailer: it sends **real email**, is
rate-limited to a handful per hour, and `@test.com` addresses receive nothing.
Options, in order of preference:
1. Test reset/invite flows with a real inbox (e.g. the owner's address).
2. Run the full local stack for that session: `supabase start` (Docker required),
   point `.env.local` at the printed local URL/keys, read outbound mail in the
   inbucket UI at http://127.0.0.1:54324. Switch `.env.local` back afterward.

## Windows environment notes

- The repo path contains a space (`Git Clones`) — always quote absolute paths in
  commands.
- The default shell is PowerShell 5.1: `&&` does not chain commands; use `;` or
  separate invocations, or prefer `npm run <script>`.
- The repo is LF; git's CRLF warnings on Windows are harmless — do not "fix" line
  endings.
- Node 24 / npm are on PATH; scripts run with `npx tsx --env-file=.env.local
  scripts/<name>.ts` (tsx is not a dependency; npx fetches it).
