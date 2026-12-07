#!/usr/bin/env bash
# Starts PostgreSQL (docker compose) and waits until it is healthy.
# Usage: pnpm db:up
set -euo pipefail
# shellcheck source=scripts/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

require_docker
require_env_file

echo "Starting PostgreSQL and waiting until it is healthy..."
if ! docker compose up --detach --wait --wait-timeout 90 postgres; then
  echo "PostgreSQL did not become healthy. Logs: docker compose logs postgres" >&2
  echo "See docs/development.md#troubleshooting." >&2
  exit 1
fi
echo "PostgreSQL is healthy on 127.0.0.1:$(docker compose port postgres 5432 | cut -d: -f2)."
