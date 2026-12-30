# Dev environment runbook

How to run, verify, and change this app locally. Read this once at the start of every
implementation session. PLAN.md §0 defines the session protocol; this file defines the
environment it runs in.

## Two databases — keep them apart (user decision 2026-12-20)

| | Local (Docker) | Production (hosted) |
|---|---|---|
| What | `supabase start` on this machine, http://127.0.0.1:54321 | Supabase project `grojoxrglzkxpenizmax` |
| Data | Made-up only: Test National → Test Chapter and the `@test.com` logins | Real people only — the real roster |
| Used for | All development, browser checks, e2e, the persona RLS suite, rehearsing migrations | The live site |
| Email | Caught locally at http://127.0.0.1:54324 — nothing is sent | Real email |
| Keys | `.env.local` | `.env.prod` (gitignored; the app never loads it) and Vercel |

Rules:

- **`.env.local` points at Docker.** Check before a session:
  `NEXT_PUBLIC_SUPABASE_URL` must start with `http://127.0.0.1`. Never put the
  hosted keys back in `.env.local`.
- **Never load the real roster into Docker** (`scripts/export-v3-data.json`,
  `scripts/import-v3.ts`) and **never create test logins in production** — the
  seed scripts refuse any address that is not local.
- **Production is reached from this machine in exactly one way:** a deliberate
  `supabase db push` of reviewed migrations, confirmed by the owner each time.
  (`supabase db push`, `supabase db dump` without `--local`, and
  `supabase migration list` talk to the linked hosted project, whatever
  `.env.local` says.)

## The stack at a glance

- **App:** `npm run dev` → http://localhost:3000. Login page is `/login`.
  URL shape after login: `/[code]/[group]/<feature>`, where `code` is the
  organization's short address code (`organizations.code`). Locally the test
  tenant is `/tn-tc/{chapter,housing-corp,alumni}/…`. Old
  `/[parent]/[org]/[group]/…` addresses redirect to the short ones.
- **Database:** the local Supabase stack in Docker Desktop. `supabase start`
  builds it by replaying every file in `supabase/migrations/` from empty, so the
  schema is the same as production's (compared 2026-12-20: identical to
  `supabase/schema-reference.sql`).
- **`.env.local`** (gitignored, required): `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — the local
  values, printed by `supabase status`.

### Starting a session

1. Docker Desktop running.
2. `npm run db:local:start` (a minute or two; safe to run when already up).
3. First time, or after a reset: `npm run db:local:seed`.
4. `npm run dev`.

`npm run db:local:reset` wipes the local database, replays the migrations and
seeds again — use it freely; nothing local is precious. `npm run db:local:stop`
stops the containers and keeps the data.

Other projects on this machine run their own local Supabase stacks on other
ports (554xx, 563xx); this one uses the defaults (543xx).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server on :3000 |
| `npm run check` | Biome lint/format + tsgo typecheck + Vitest — the finish line for every task |
| `npm run check:full` | `check` + production build |
| `npm run test:watch` | Vitest in watch mode |
| `npm run db:local:start` / `:stop` | Start / stop the local Supabase stack |
| `npm run db:local:seed` | Build the test tenant, logins and sample feature data (local only) |
| `npm run db:local:reset` | Wipe local, replay migrations, seed |
| `npm run types:db` | Regenerate `lib/supabase/types.ts` from the **local** database |
| `npm run test:rls` | Persona RLS suite against whatever `.env.local` points at (local) |

## Schema change recipe (exact sequence, no substitutions)

1. Create `supabase/migrations/<YYYYMMDDNNNNNN>_descriptive_name.sql` — copy the
   numbering style of the existing files (date prefix + counter). Never edit a
   migration that has already been pushed; always add a new file. Save it as
   UTF-8 **without** a byte-order mark (the local loader rejects one), and never
   refer to a row by an id that only exists in production.
2. `supabase migration up` — applies it to the **local** database. If it needs
   reworking, edit the file and `npm run db:local:reset`.
3. `npm run types:db` (generate to a temp file first if the stack might be down —
   the redirect truncates `types.ts` on failure).
4. Build and verify the feature locally; `npm run check`.
5. Regenerate the reference: `supabase db dump --local --schema public` →
   `supabase/schema-reference.sql` (dump to a temp file, then restore the header
   comment), and bump `REF_UPTO` in `test/rls-local/run.sh`.
6. Commit the migration + types + reference with the feature code; open the PR.
7. **Production:** `supabase db push --dry-run`, show the owner the list, and
   push only on their yes. The code that needs the migration must not be merged
   to `main` before the push.

Never hand-edit `lib/supabase/types.ts` — it is generated output.

## Test logins (local database only)

`scripts/seed-dev.ts` builds the test tenant idempotently — **Test National →
Test Chapter** (`tn-tc`): groups `chapter` (primary), `housing-corp` (oversees
the chapter), `alumni` (supports it); every module on; a Test House with Rooms
101/102. `scripts/seed-features.ts` adds sample requirements, events, prospects,
polls, housing, a budget and reimbursements. All passwords `password123`:

| Login | What it is |
|---|---|
| `officer@test.com` | full access in the chapter and the alumni group; Room 101 |
| `member@test.com` | plain (limited) chapter member — sees own data only; Room 102 |
| `admin@test.com` | full access in the chapter and the housing corp (overseer) |
| `outsider@test.com` | valid login, no membership anywhere — must see nothing |
| `platform@test.com` | platform admin, no membership — for `/platform-admin/*` |

**Leftovers in production (see the PLAN ledger, 2026-12-20):** the Test
National tenant was deleted on 2026-12-21, but the four `@test.com` people
still exist there (sample rows they made inside the real chapter point at them). Sign-in is disabled for `officer@`, `member@` and `outsider@`;
`admin@test.com` is the owner's. Do not sign in to the live site with any of
them, and do not re-enable them.

## Verifying in the running app

- "Done" means the accept criterion was exercised in the browser, not that
  `npm run check` passed. Drive the actual flow.
- Look rows up in the local Studio (http://127.0.0.1:54323) rather than guessing.
- **RLS verification is not UI verification.** To prove a member can't touch other
  people's rows, act as that member (second browser profile / incognito logged in as
  the plain member) or hit the REST API with that user's JWT. Hidden buttons prove
  nothing.

## Email flows

Locally nothing leaves the machine: every message the local auth service sends
(password reset, invitation) lands in the inbox at http://127.0.0.1:54324.
Production sends real email through Supabase's mailer — never trigger it from a
development session.

## Windows environment notes

- The repo path contains a space (`Git Clones`) — always quote absolute paths in
  commands.
- The default shell is PowerShell 5.1: `&&` does not chain commands; use `;` or
  separate invocations, or prefer `npm run <script>`.
- The repo is LF; git's CRLF warnings on Windows are harmless — do not "fix" line
  endings.
- Node 24 / npm are on PATH; scripts run with `npx tsx --env-file=.env.local
  scripts/<name>.ts` (tsx is not a dependency; npx fetches it).

## Timers (scheduled runs)

`vercel.json` schedules one run a day, `/api/cron/reminders` at 14:00 UTC. It
sends requirement and minutes reminders and runs the chore timer (records
missed chores, fills in coming turns, sends the day's chore reminders).

`/api/cron/chores` runs the chore timer alone and is NOT scheduled. With only
the daily run, "open now", "you missed it" and "up for grabs" notices can be
up to a day late. To send them close to the time, call it every 15 minutes:
either add it to `vercel.json` (`*/15 * * * *`; the hosting plan has to allow
more than one run a day, or the deploy is refused) or call it from any outside
scheduler with the header `Authorization: Bearer <CRON_SECRET>`. It is safe to
call as often as wanted: each notice is sent once.

## Phone notifications (web push)

Off until three things are true; until then nothing is sent and nobody
is offered the option, so an unfinished setup shows no errors.

1. The server has a push key pair. Make one once with
   `npx web-push generate-vapid-keys`, then set
   `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (keep the
   private one secret; changing the pair later disconnects every device).
2. `NEXT_PUBLIC_APP_URL` is the site's https address.
3. A platform admin turns on **Phone notifications** in
   `/platform-admin/settings`.

Each person then turns on "Notify me on this device" in My settings.
The service worker (`public/sw.js`) only registers in a production
build, so push cannot be tried with `npm run dev`. On an iPhone the site
must first be added to the home screen.
