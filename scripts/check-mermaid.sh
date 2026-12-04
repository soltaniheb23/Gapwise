#!/usr/bin/env bash
# Render every Mermaid diagram in the repository's Markdown files with
# mermaid-cli. Fails (exit 1) if any diagram does not render, and prints
# which file failed.
#
# Usage (from the repository root):  scripts/check-mermaid.sh
# Requires Node.js (LTS). mermaid-cli is fetched with npx.
set -euo pipefail

MERMAID_CLI_VERSION="${MERMAID_CLI_VERSION:-12.2.0}"

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

# Chrome's sandbox does not work on GitHub-hosted runners (and in many
# containers), so puppeteer must start it with --no-sandbox.
puppeteer_config="$tmp_dir/puppeteer-config.json"
cat > "$puppeteer_config" <<'JSON'
{ "args": ["--no-sandbox", "--disable-setuid-sandbox"] }
JSON

# Every Markdown file that contains a ```mermaid block.
mapfile -t files < <(
  grep -rlE '^[[:space:]]*```mermaid' --include='*.md' \
    --exclude-dir=node_modules --exclude-dir=.git . | sort
)

if [[ ${#files[@]} -eq 0 ]]; then
  echo "No Mermaid diagrams found."
  exit 0
fi

failed=()
for file in "${files[@]}"; do
  count="$(grep -cE '^[[:space:]]*```mermaid' "$file")"
  echo "Rendering $count diagram(s) in $file"
  out="$tmp_dir/$(echo "$file" | tr '/' '_')"
  if ! npx -y -p "@mermaid-js/mermaid-cli@${MERMAID_CLI_VERSION}" mmdc \
      --puppeteerConfigFile "$puppeteer_config" \
      --input "$file" --output "$out" --quiet; then
    echo "::error file=${file#./}::Mermaid diagram failed to render in ${file#./}"
    failed+=("$file")
  fi
done

if [[ ${#failed[@]} -gt 0 ]]; then
  echo
  echo "Mermaid check failed in ${#failed[@]} file(s):"
  printf '  %s\n' "${failed[@]}"
  exit 1
fi

echo
echo "All Mermaid diagrams rendered (${#files[@]} file(s))."
