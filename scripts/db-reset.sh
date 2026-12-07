#!/usr/bin/env bash
# Deletes the local database volume and builds everything again:
# roles and databases (init scripts), checks, migrations and seed.
# Usage: pnpm db:reset          (asks for confirmation)
#        pnpm db:reset --yes    (no question, for scripts)
set -euo pipefail
# shellcheck source=scripts/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

VOLUME=gapwise-pgdata

assume_yes=false
for arg in "$@"; do
  case "$arg" in
    --yes | -y) assume_yes=true ;;
    *)
      echo "Unknown option: $arg. Usage: pnpm db:reset [--yes]" >&2
      exit 2
      ;;
  esac
done

require_docker
require_env_file

if [[ "$assume_yes" != true ]]; then
  if [[ ! -t 0 ]]; then
    echo "No terminal to ask for confirmation. Run: pnpm db:reset --yes" >&2
    exit 1
  fi
  read -r -p "This deletes ALL local data in the volume $VOLUME (databases gapwise and gapwise_test). Continue? [y/N] " answer
  if [[ ! "$answer" =~ ^[Yy]([Ee][Ss])?$ ]]; then
    echo "Cancelled. Nothing was changed."
    exit 0
  fi
fi

echo "Stopping PostgreSQL and removing the volume $VOLUME..."
docker compose rm --stop --force postgres
if docker volume inspect "$VOLUME" >/dev/null 2>&1; then
  docker volume rm "$VOLUME" >/dev/null
fi

"$REPO_ROOT/scripts/db-up.sh"
"$REPO_ROOT/scripts/db-check.sh"

echo
echo "Migrate step:"
pnpm --silent run db:migrate
echo "Seed step:"
pnpm --silent run db:seed

echo
echo "Database reset done."
