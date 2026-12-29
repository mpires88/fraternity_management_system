#!/usr/bin/env bash
# Offline RLS suite: loads the schema dump + a synthetic tenant into a local
# Postgres and runs SQL assertions as different signed-in personas.
#
#   test/rls-local/run.sh                 # live schema: baseline.test.sql + applied/*.test.sql
#   test/rls-local/run.sh proposed        # + supabase/proposed/*.sql and proposed/*.test.sql
#
# Needs a Postgres 15+ superuser connection; set PGHOST/PGPORT/PGUSER (libpq
# env vars). Uses and DROPS the database named by RLS_DB (default rls_local).
# Never point this at a Supabase project.
set -euo pipefail
shopt -s nullglob
# Test files build on each other in plain byte order (stage before
# stage_proposals); other locales sort the names differently.
export LC_ALL=C
# Last migration included in supabase/schema-reference.sql. Later migrations are
# loaded on top of the snapshot. Bump this (or drop the loop) when the snapshot
# is regenerated with `supabase db dump` (needs Docker).
REF_UPTO=20261220000004
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB="${RLS_DB:-rls_local}"
MODE="${1:-baseline}"
P=(psql -q -v ON_ERROR_STOP=1)

"${P[@]}" -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB" >/dev/null
load() { "${P[@]}" -d "$DB" -f "$1" >/dev/null 2>"$ROOT/test/rls-local/.last-error" || { echo "FAILED loading $1"; cat "$ROOT/test/rls-local/.last-error"; exit 1; }; }

load "$ROOT/test/rls-local/bootstrap.sql"
load "$ROOT/supabase/schema-reference.sql"
load "$ROOT/test/rls-local/fixture.sql"
# Same order as before the move: fixture first, then the newer migrations on top.
for f in "$ROOT"/supabase/migrations/*.sql; do
  v=$(basename "$f"); v=${v%%_*}
  if [ "$v" -gt "$REF_UPTO" ]; then
    # No storage schema here (see below): a migration that touches storage
    # is skipped and has to be verified against a real Supabase stack.
    if grep -q 'storage\.' "$f"; then continue; fi
    load "$f"
  fi
done
if [ "$MODE" = proposed ]; then
  for f in "$ROOT"/supabase/proposed/*.sql; do
    # This harness has no storage schema: a proposal that touches storage
    # cannot be loaded or proven here — verify it against the hosted project.
    if grep -q 'storage\.' "$f"; then echo "skip $(basename "$f") (touches storage)"; continue; fi
    load "$f"
  done
fi
TESTS=("$ROOT"/test/rls-local/baseline.test.sql "$ROOT"/test/rls-local/applied/*.test.sql)
if [ "$MODE" = proposed ]; then
  TESTS+=("$ROOT"/test/rls-local/proposed/*.test.sql)
fi
OUT=""
for f in "${TESTS[@]}"; do
  OUT+=$(psql -At -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" 2>&1 | grep -E '^(ok   |FAIL |psql:)' || true)$'\n'
done
rm -f "$ROOT/test/rls-local/.last-error"

printf '%s' "$OUT" | grep -v '^$' || true
FAILS=$(printf '%s' "$OUT" | grep -cE '^(FAIL |psql:)' || true)
TOTAL=$(printf '%s' "$OUT" | grep -cE '^(ok   |FAIL )' || true)
echo "$((TOTAL - FAILS)) passed, $FAILS failed"
[ "$FAILS" = 0 ] && [ "$TOTAL" != 0 ]
