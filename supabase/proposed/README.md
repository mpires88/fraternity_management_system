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
| `officer_cutoff_group_time.sql` | Officer access ends at the group's own midnight: `group_today()` replaces `CURRENT_DATE` in the four officer helpers (user decision 2026-12-19). Test: `test/rls-local/proposed/officer_cutoff.test.sql`. |
| `groups_platform_admin_only.sql` | Only platform admins add or remove groups; the group's own admins (and platform admins) edit it; `organization_admins` no longer read (user decision 2026-12-19). Test: `test/rls-local/proposed/groups.test.sql`. |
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
