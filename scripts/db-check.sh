#!/usr/bin/env bash
# Checks that the local database roles and databases are set up safely.
# Prints PASS or FAIL per check and exits 1 if any check fails.
# Usage: pnpm db:check
#
# The role checks run as the bootstrap superuser over the container's local socket.
# The connection checks log in as gapwise_app over TCP with its password, the same
# way the API does.
set -euo pipefail
# shellcheck source=scripts/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

require_docker
if ! postgres_is_running; then
  echo "PostgreSQL is not running. Start it with: pnpm db:up" >&2
  exit 1
fi

failures=0

report() {
  local ok="$1" description="$2"
  if [[ "$ok" == "t" ]]; then
    echo "PASS  $description"
  else
    echo "FAIL  $description"
    failures=$((failures + 1))
  fi
}

# Runs a query that returns one boolean, as the bootstrap superuser.
# Any error (for example a missing database) counts as "f".
query_bool() {
  local db="$1" sql="$2"
  docker compose exec -T postgres sh -c \
    'psql -X -q -t -A -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1" -c "$2"' \
    sh "$db" "$sql" 2>/dev/null || echo f
}

# Checks one role attribute in pg_roles. A missing role counts as a failure.
check_role() {
  local role="$1" condition="$2" description="$3"
  report "$(query_bool postgres \
    "SELECT coalesce((SELECT $condition FROM pg_roles WHERE rolname = '$role'), false)")" \
    "$description"
}

check_role gapwise_app 'NOT rolsuper' 'gapwise_app is not a superuser'
check_role gapwise_app 'NOT rolbypassrls' 'gapwise_app does not have BYPASSRLS'
check_role gapwise_app 'NOT rolcreatedb' 'gapwise_app cannot create databases'
check_role gapwise_app 'NOT rolcreaterole' 'gapwise_app cannot create roles'
check_role gapwise_owner 'NOT rolsuper' 'gapwise_owner is not a superuser'
check_role gapwise_owner 'rolbypassrls' 'gapwise_owner has BYPASSRLS'

for db in gapwise gapwise_test; do
  report "$(query_bool postgres \
    "SELECT EXISTS (SELECT 1 FROM pg_database d JOIN pg_roles r ON r.oid = d.datdba
                    WHERE d.datname = '$db' AND r.rolname = 'gapwise_owner')")" \
    "database $db exists and is owned by gapwise_owner"

  # Tables, views, sequences, indexes and every other relation in pg_class.
  report "$(query_bool "$db" \
    "SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gapwise_app')
        AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner
                        WHERE r.rolname = 'gapwise_app')")" \
    "gapwise_app owns no relation in $db"

  # Over TCP with the password from .env (passed to the container), like the API.
  if docker compose exec -T postgres sh -c \
    'PGPASSWORD="$GAPWISE_APP_PASSWORD" psql -X -q -t -A -v ON_ERROR_STOP=1 -h 127.0.0.1 -U gapwise_app -d "$1" -c "SELECT 1"' \
    sh "$db" >/dev/null 2>&1; then
    report t "gapwise_app can connect to $db with its password"
  else
    report f "gapwise_app can connect to $db with its password"
  fi
done

if ((failures > 0)); then
  echo
  echo "$failures check(s) failed. If you changed .env or the init scripts after the volume was created, run: pnpm db:reset" >&2
  exit 1
fi
echo
echo "All database checks passed."
