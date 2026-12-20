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
| `founder_flag.sql` | `group_memberships.is_founder`, so family lines can tell a founder from a missing big brother. Requested 2026-12-11. Not harness-tested. (`membership_write_hardening` is now applied, so this can go next.) |

**Adopted 2026-12-13** (now `supabase/migrations/20261212000001`–`…04`, pushed to
the live database; their offline tests moved to `test/rls-local/applied/`):
`membership_write_hardening`, `requirement_write_hardening`,
`person_admin_edit`, `phase18_oversight`.

**Adopted 2026-12-18** (now `supabase/migrations/20261218000001`, pushed to the
live database): `group_settings_write`.

**Adopted 2026-12-19** (now `supabase/migrations/20261219000001`, pushed to the
live database): `prospect_photo_privacy`.

**Adopted 2026-12-19** (now `supabase/migrations/20261219000002`–`…03`, pushed to
the live database; their offline tests moved to `test/rls-local/applied/`):
`office_needs_eligible_status`, `relationships_platform_admin_only`.

**Adopted 2026-12-19, evening** (now `supabase/migrations/20261220000001`–`…02`, pushed
to the live database; tests moved to `test/rls-local/applied/`):
`officer_cutoff_group_time`, `groups_platform_admin_only`.
