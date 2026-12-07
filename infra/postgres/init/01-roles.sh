#!/usr/bin/env bash
# Creates the two Gapwise database roles. Runs once, when the volume is created.
# See docs/data-model.md#database-roles and docs/development.md#database-roles-and-why.
#
#   gapwise_owner  Owns the schema and every object. Used only by migrations and seeds.
#                  BYPASSRLS, because tenant tables use FORCE ROW LEVEL SECURITY: without
#                  it, a data migration would see no rows and silently update 0 rows.
#                  CREATEDB, because `prisma migrate dev` creates a temporary shadow
#                  database (GRC-7).
#   gapwise_app    Used by the API. No superuser, no BYPASSRLS, owns nothing, so
#                  row-level security always applies to it.
set -euo pipefail

require_password() {
  local name="$1"
  if [[ -z "${!name:-}" ]]; then
    echo "01-roles.sh: $name is empty or missing. Set it in the root .env file, then run pnpm db:reset." >&2
    exit 1
  fi
}

require_password GAPWISE_OWNER_PASSWORD
require_password GAPWISE_APP_PASSWORD

# Passwords are passed as psql variables (:'name' quotes them as SQL literals),
# so they are quoted safely and never appear in the SQL text or in the logs.
psql -v ON_ERROR_STOP=1 --no-psqlrc \
  --username "$POSTGRES_USER" --dbname postgres \
  -v owner_password="$GAPWISE_OWNER_PASSWORD" \
  -v app_password="$GAPWISE_APP_PASSWORD" <<'SQL'
CREATE ROLE gapwise_owner WITH
  LOGIN NOSUPERUSER BYPASSRLS CREATEDB NOCREATEROLE NOREPLICATION
  PASSWORD :'owner_password';

CREATE ROLE gapwise_app WITH
  LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION
  PASSWORD :'app_password';
SQL

echo "01-roles.sh: created roles gapwise_owner and gapwise_app."
