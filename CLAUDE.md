# Project context

This is Chapter Portal (domain: chapterportal.app), the chapter management platform.

- **`docs/PLAN.md` is the active implementation plan — read it before making changes.**
  Its §0 session protocol (git rules, escalation rules, progress ledger) is binding.
- `docs/DEV.md` is the environment runbook: local Docker database, test users,
  schema-change recipe, how to verify in the running app.
- `docs/SPEC.md` is the long-term product vision, NOT the build order. Where they
  conflict, PLAN.md wins.
- Schema ground truth is the generated `lib/supabase/types.ts`.

## Environment
- Windows 11; the repo path contains a space (`Git Clones`) — always quote paths.
- Default shell PowerShell 5.1: `&&` does not chain; use `;` or npm scripts.
- Development runs on a local Supabase stack in Docker (`npm run db:local:start`,
  made-up data only). The hosted project is PRODUCTION with real people:
  `supabase db push` goes there and needs the owner's yes every time — see
  `docs/DEV.md`.

## Stack
- Next.js 16 (App Router) + React 19
- Supabase (database, auth, storage)
- Tailwind CSS v4 + shadcn/ui
- TypeScript (typecheck via tsgo), Biome (lint + format), Vitest

## Commands
- `npm run check` — Biome + typecheck + tests. Must pass before a task is done.
- After any schema change: `supabase migration up` (local), then
  `npm run types:db`; production gets `supabase db push` only on the owner's yes

## Tenancy model (v3 — frozen, do not redesign)

```
parent_organizations (national, e.g. Sigma Nu)
  └─ organizations (chapter entity, e.g. Epsilon Theta)
       └─ groups (chapter / housing_corp / advisory_board; one is_primary)
            └─ group_memberships (person + role_type_id + status_id)
```

- `persons` are platform-level (one row per auth user, never deleted) and can belong
  to many groups with different roles.
- Feature tables hang off `group_id`. Keep every feature group-generic — never key
  behavior on `group_type === 'chapter'`.
- URL shape: `/[code]/[group]/[feature]` — `code` is the organization's short
  address code (`organizations.code`, e.g. `sn-mit`). Old
  `/[parent]/[org]/[group]/…` addresses redirect.
- Cross-group links live in `group_relationships` (e.g. housing corp oversees chapter).

## Key rules
- Always use `term_id` — never semester + year
- Always use `role_type_id` (what you are) + `status_id` (current standing) — never
  hardcoded role names. (`membership_type_id` is dead; if you see it, it's stale code.)
- A person can hold multiple active roles per group; effective permissions are the
  most permissive active role, restricted by status overrides
  (`lib/utils/permissions.ts` — unit-tested, don't reimplement)

---

## Architecture

Three-layer separation — never skip layers:

```
actions/   →   lib/ (pure logic)   →   dal/ (DB only)
```

### Actions (`actions/**/*.action.ts`)
- Use helpers from `@/actions/utils/action-helpers` (see table below)
- Always return `ActionResult<T>` — never `T | null`
- Never call Supabase directly — call DAL functions
- Don't add try/catch — the core engine handles it
- Validate input with Zod schemas from `lib/validations/`

```ts
// Pattern
export const updateMember = createOrgAuthenticatedAction(
  async (supabase, user, groupId, input: UpdateInput) =>
    updateMemberDal(supabase, groupId, input),
  { revalidatePaths: ['/members'] }
)
```

### DAL (`dal/**/*.ts`)
- Only place that touches the database
- First param is always `supabase: DbClient`
- Return `DalResult<T>` or `MutationResult<T>`

```ts
// Pattern
export async function getMembersDal(
  supabase: DbClient,
  groupId: string
): Promise<Member[]> {
  const { data } = await supabase.from('group_memberships')
    .select('*, persons(*)')
    .eq('group_id', groupId)
  return data ?? []
}
```

### Lib (`lib/**/*.ts`)
- Pure business logic, no DB access
- Permission resolution, term date math, audience expansion, etc.

---

## Auth, org context & RLS — how it actually works

- Session: `@supabase/ssr` cookies; `middleware.ts` refreshes the session and
  redirects unauthenticated users to `/login` (login itself goes through
  `POST /api/auth/login`).
- **Database security is `auth.uid()`-based RLS**, via SECURITY DEFINER helpers:
  - `get_my_group_ids()` — groups where I have an active, non-expelled membership
  - `get_my_organization_ids()` — same at organization level
  - Never query `group_memberships` directly inside a policy (causes RLS recursion).
  - `get_my_org_ids()` is a deprecated back-compat alias — don't use in new policies.
- The `currentOrgId` cookie (set on group navigation, injected as an `x-org-id`
  header by `lib/supabase/server.ts`) is **app-level UX state only — no RLS policy
  reads it**. Do not treat it as a security boundary.
- Group context for pages comes from `getGroupContext` (`dal/group-context.ts`) via
  the `[group]/layout.tsx` → `OrgProvider` → `useOrg()` chain.
- Management UI is gated on `access_level === 'full'` (see `admin/page.tsx`).

---

## Action Helper Reference

| Helper | When to use |
|--------|-------------|
| `createAuthenticatedAction` | Mutation with input, no org context |
| `createNoInputAuthenticatedAction` | Mutation without input |
| `createAuthenticatedQueryAction` | Query with input (null → error) |
| `createNoInputQueryAction` | Query without input (null → error) |
| `createValidatedAction` | Mutation with Zod validation |
| `createOrgAuthenticatedAction` | Org-scoped mutation with input |
| `createNoInputOrgAuthenticatedAction` | Org-scoped mutation without input |
| `createOrgQueryAction` | Org-scoped query with input |
| `createNoInputOrgQueryAction` | Org-scoped query without input |
| `createValidatedOrgAction` | Org-scoped mutation with Zod validation |
| `createOptionalAuthAction` | Auth optional (e.g. voting) |

Note: "org-scoped" helpers scope to the current **group** (the cookie stores a group
id — the "org" naming predates the v3 groups layer).

---

## File & Naming Conventions
- Files: `kebab-case.ts`; Components: `PascalCase.tsx`; Actions: `*.action.ts`
- Migrations: `YYYYMMDD_NNNNNN_descriptive_name.sql`
  (e.g. `20260405000001_add_requirements.sql`)
- RLS policies: `table_name_select`, `table_name_insert`, `table_name_update`,
  `table_name_delete`
- `@/*` maps to project root
- Schema reference: `supabase/schema-reference.sql` — regenerate after schema changes
  (`supabase db dump --schema public`); if it disagrees with `lib/supabase/types.ts`,
  types.ts wins

## Recurring review findings — check BEFORE shipping a feature

Every one of these shipped at least twice (budgets, reimbursements, issues,
housing) before being caught in review. Check them explicitly:

1. **Guarded UPDATE/DELETE must verify a row changed.** Supabase returns no
   error when RLS or a status filter matches 0 rows. Every compare-and-set
   mutation needs `.select('id')` + a `data?.length` check, or it reports
   success on a no-op and fires phantom notifications.
2. **RLS UPDATE policies need explicit WITH CHECK.** Without it, USING is
   applied to the NEW row: a status transition whose new value fails the old
   row's branch is silently blocked (holders couldn't submit proposals), and
   unpinned columns (`group_id`, `approver_group_id`,
   `escalated_to_group_id`) let rows be re-pointed across groups. Freeze
   identity columns and gate cross-group routing in a BEFORE trigger.
3. **Notifications across groups need the service role.** With the actor's
   client you cannot read another group's membership (audience comes back
   empty) and cannot insert notifications into a group you're not in (RLS
   rejects, the best-effort catch hides it). Gate app-side, then deliver via
   the service-role client — and address the notification to the RECIPIENT's
   group (for hrefs and RLS), never the cookie group.
4. **Private storage buckets: scope SELECT and set limits.** `USING
   (bucket_id = '…')` is platform-wide read for every logged-in user. Scope
   reads to the uploader + the people in the flow, set
   `file_size_limit`/`allowed_mime_types`, and ship the signed-URL viewing
   path in the same task as the upload (receipts and issue photos both
   shipped upload-only).
5. **Actions must authorize, not just rely on RLS.** RLS silently no-ops
   (see 1) — assert the module/admin gate in the action
   (`supabase.rpc('get_my_module_admin_group_ids', …)` pattern) for a
   friendly error, and check the target row belongs to the current group.
6. **Money/points math in integer cents** (`Math.round(x * 100)`), never
   float sums; **dates in the user's local timezone**
   (`toLocaleDateString('en-CA')`, never `toISOString().slice(0,10)`).
7. **Internal SQL functions: revoke from `anon, authenticated` by name.**
   `REVOKE ALL … FROM PUBLIC` alone leaves a SECURITY DEFINER function
   callable through the API with the public key, because Supabase grants
   both roles on every new function. Write
   `REVOKE ALL ON FUNCTION f(...) FROM PUBLIC, anon, authenticated;`
   (17 functions shipped open this way, see `20261221000017`).

## What NOT to do
- Don't call Supabase in page components or components — use actions/DAL
- Don't hardcode role names — use `role_type_id` / `status_id`
- Don't use `semester + year` — use `term_id`
- Don't return `T | null` from actions — use `ActionResult<T>`
- Don't add try/catch in actions — the core engine handles it
- Don't key behavior on a specific group type — features must work for the chapter
  and the housing corp alike
- Don't build parked SPEC.md features (elections, rush, budgets, house, …) unless
  PLAN.md or the user says so
