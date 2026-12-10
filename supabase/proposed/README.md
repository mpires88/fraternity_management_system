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
| `membership_write_hardening.sql` | Fix for a confirmed privilege-escalation hole. AWAITING USER APPROVAL. |
