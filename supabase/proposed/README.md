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
| `phase18_oversight.sql` | Phase 18.1–18.3 + the 18.6 column. Approved in principle 2026-12-10. |
| `membership_write_hardening.sql` | Fix for a confirmed privilege-escalation hole. Approved 2026-12-10. |
| `requirement_write_hardening.sql` | Members can no longer complete verified requirements, verify themselves or record their own payments. Approved 2026-12-10. |
| `person_admin_edit.sql` | Group admins can edit their members' profile rows; login link frozen. Approved 2026-12-10. |
| `prospect_photo_privacy.sql` | Prospect photos readable only by the prospect's group (were platform-wide). Written 2026-12-10 on the user's rule "only brothers in this chapter should be able to see prospects". Not harness-tested (no storage schema locally). |
| `founder_flag.sql` | `group_memberships.is_founder`, so family lines can tell a founder from a missing big brother. Requested 2026-12-11. Not harness-tested. Adopt after `membership_write_hardening.sql`. |
