#!/usr/bin/env bash
# Shared helpers for the db-* scripts. Sourced, not run.

# Run from the repository root, so `docker compose` finds docker-compose.yml and .env.
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT" || exit 1

require_env_file() {
  if [[ ! -f .env ]]; then
    echo "No .env file at the repository root. Create it with: cp .env.example .env" >&2
    exit 1
  fi
}

require_docker() {
  if ! docker compose version >/dev/null 2>&1; then
    echo "Docker with the Compose plugin is required (docker compose). See docs/development.md#local-setup." >&2
    exit 1
  fi
}

postgres_is_running() {
  [[ -n "$(docker compose ps --status running --quiet postgres 2>/dev/null)" ]]
}
