#!/usr/bin/env bash
# Creates the Gapwise databases and the privileges of gapwise_app. Runs once, when
# the volume is created, after 01-roles.sh.
#
#   gapwise       local development
#   gapwise_test  integration tests (later tickets)
#
# Both are owned by gapwise_owner. gapwise_app gets only CONNECT, USAGE on schema
# public, and data privileges through DEFAULT PRIVILEGES: every table, sequence and
# function that gapwise_owner creates later (in the migrations) is covered
# automatically. gapwise_app can never create objects.
#
# Table-specific limits (audit_log: SELECT and INSERT only; control: SELECT only)
# are applied by the migrations in GRC-7, with REVOKE on those tables.
set -euo pipefail

for db in gapwise gapwise_test; do
  # CREATE DATABASE cannot run inside a transaction block, so it gets its own call.
  psql -v ON_ERROR_STOP=1 --no-psqlrc \
    --username "$POSTGRES_USER" --dbname postgres \
    -v db="$db" <<'SQL'
CREATE DATABASE :"db" OWNER gapwise_owner;
-- Only the two Gapwise roles may connect (PUBLIC may connect to every database by default).
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"db" TO gapwise_app;
SQL

  psql -v ON_ERROR_STOP=1 --no-psqlrc --single-transaction \
    --username "$POSTGRES_USER" --dbname "$db" <<'SQL'
-- Nobody but the owner creates objects in schema public.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO gapwise_owner;
GRANT USAGE ON SCHEMA public TO gapwise_app;

-- Privileges for objects that gapwise_owner creates from now on.
ALTER DEFAULT PRIVILEGES FOR ROLE gapwise_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gapwise_app;
ALTER DEFAULT PRIVILEGES FOR ROLE gapwise_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO gapwise_app;
ALTER DEFAULT PRIVILEGES FOR ROLE gapwise_owner IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO gapwise_app;
SQL

  echo "02-databases.sh: created database $db (owner gapwise_owner)."
done
