#!/usr/bin/env bash
# Runs the pgTAP database tests against a throwaway local Postgres.
#   1. starts a temporary cluster (deleted afterwards)
#   2. loads supabase/test-support/supabase_shim.sql (auth.uid(), roles)
#   3. applies supabase/migrations/*.sql in filename order
#   4. runs supabase/tests/*.test.sql with pg_prove
# CI also runs the same tests against the real Supabase stack (`pnpm db:test:supabase`).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"
PORT="${AMOR_TEST_PGPORT:-54329}"
DATA="$(mktemp -d /tmp/amor-pg-XXXXXX)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$DATA"; RUN_AS=(runuser -u postgres --); fi
cleanup() { "${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

"${RUN_AS[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres -A trust --encoding=UTF8 --locale=C.UTF-8 >/dev/null
"${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -w start >/dev/null

PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h /tmp -p "$PORT" -U postgres)
"${PSQL[@]}" -d postgres -c "create database amor_test" >/dev/null
"${PSQL[@]}" -d amor_test -c "create extension pgtap" >/dev/null
"${PSQL[@]}" -d amor_test -f "$ROOT/supabase/test-support/supabase_shim.sql" >/dev/null
shopt -s nullglob
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -d amor_test -f "$f" >/dev/null; done

pg_prove -h /tmp -p "$PORT" -U postgres -d amor_test "$@" "$ROOT"/supabase/tests/*.test.sql
