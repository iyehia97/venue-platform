#!/usr/bin/env bash
# Runs all migrations, seeds and database tests against a throwaway local
# PostgreSQL cluster (no Docker or Supabase CLI needed).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGTEST_PORT:-54329}"
DATA="$(mktemp -d)"
cleanup() { "${AS[@]}" "$PG_BIN/pg_ctl" -D "$DATA/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
AS=()
OUT="$(mktemp)"
trap cleanup EXIT

# initdb refuses to run as root; use the postgres system user in that case.
AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$DATA"; chmod 755 "$DATA"; AS=(runuser -u postgres --); fi
"${AS[@]}" "$PG_BIN/initdb" -D "$DATA/db" -U postgres --auth=trust >/dev/null
"${AS[@]}" "$PG_BIN/pg_ctl" -D "$DATA/db" -o "-p $PORT -k $DATA -c timezone=UTC" -l "$DATA/db/pg.log" -w start >/dev/null
PSQL=(psql -h "$DATA" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -d postgres -c 'create database app_test' >/dev/null
run() { echo "→ $(basename "$1")"; "${PSQL[@]}" -d app_test -f "$1" 2>&1 | { grep -v '^NOTICE:  ok' || true; }; test "${PIPESTATUS[0]}" -eq 0; }

run "$ROOT/supabase/tests/00_supabase_shim.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do run "$f"; done
for f in "$ROOT"/supabase/seeds/*.sql; do run "$f"; done
run "$ROOT/supabase/tests/01_helpers.sql"
echo "→ 10_access_and_lifecycle.sql"
"${PSQL[@]}" -d app_test -f "$ROOT/supabase/tests/10_access_and_lifecycle.sql" 2>&1 | tee "$OUT" | grep -E 'FAIL|ERROR|PASSED' || true
PASSES=$(grep -c 'NOTICE:  ok' "$OUT" || true)
echo "assertions passed: $PASSES"
grep -q 'ALL DATABASE TESTS PASSED' "$OUT"
echo "→ 15_storage.sql"
"${PSQL[@]}" -d app_test -f "$ROOT/supabase/tests/15_storage.sql" 2>&1 | tee "$OUT" | grep -E 'FAIL|ERROR|PASSED' || true
echo "storage assertions passed: $(grep -c 'NOTICE:  ok' "$OUT" || true)"
grep -q 'STORAGE TESTS PASSED' "$OUT"

if [ -f "$ROOT/supabase/tests/20_concurrency.sh" ]; then
  echo "→ 20_concurrency.sh"
  PSQL_CMD="${PSQL[*]} -d app_test" bash "$ROOT/supabase/tests/20_concurrency.sh"
fi
