# Proposed schema changes (NOT migrations yet)

SQL here has been written and proven only against the local offline harness
(`test/rls-local/`), never against a Supabase project. Nothing in this folder
is applied by `supabase db push`.

To adopt a file: move it into `supabase/migrations/` with a
`YYYYMMDD_NNNNNN_name.sql` name, `supabase db push` to the dev project, run
`npm run types:db`, then `npm run test:rls`. Until that happens a file here may
still be edited freely — the "never edit a pushed migration" rule starts when
it becomes a migration.

| File | Status |
|---|---|
| `prospect_photo_privacy.sql` | Prospect photos readable only by the prospect's group (were platform-wide). Written 2026-12-10 on the user's rule "only brothers in this chapter should be able to see prospects". Not harness-tested (no storage schema locally). |
| `founder_flag.sql` | `group_memberships.is_founder`, so family lines can tell a founder from a missing big brother. Requested 2026-12-11. Not harness-tested. (`membership_write_hardening` is now applied, so this can go next.) |
| `group_settings_write.sql` | Group settings can't be saved by anyone: `groups_update` ↔ `organization_admins_select` recurse, and the policy admits only organization admins (none exist for real people). Written 2026-12-18 after the Phase 19 browser pass. **Read its header before applying — a stale `organization_admins` row must be deleted first.** Not harness-tested. |

**Adopted 2026-12-13** (now `supabase/migrations/20261212000001`–`…04`, pushed to
the live database; their offline tests moved to `test/rls-local/applied/`):
`membership_write_hardening`, `requirement_write_hardening`,
`person_admin_edit`, `phase18_oversight`.
