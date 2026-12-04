# Development guide

This guide grows with the project. It covers the code checks and the documentation checks. Prerequisites and installation are in the [README](../README.md#getting-started); local setup with Docker Compose comes in GRC-6.

## Code checks

Run every command from the repository root after `pnpm install`. The root scripts run the same script in every TypeScript workspace package (`pnpm -r --if-present`), so a package without that script is skipped. Code CI that runs these on every pull request comes in GRC-11.

| Command | What it does |
| --- | --- |
| `pnpm lint` | ESLint with type-aware rules (typescript-eslint) in every TypeScript package; config in [`eslint.config.mjs`](../eslint.config.mjs). |
| `pnpm typecheck` | `tsc --noEmit` in every TypeScript package; all extend [`tsconfig.base.json`](../tsconfig.base.json) (`strict` and extra strictness flags). |
| `pnpm test` | Vitest in every package that has tests (today `@gapwise/shared`, whose tests also check that its enum lists match the [data model](data-model.md#4-enums)). |
| `pnpm build` | Builds every package that has a build step (today `@gapwise/shared` to `dist/`). |
| `pnpm format:check` | Prettier checks the whole repository; `pnpm format` fixes it. Markdown is left to markdownlint and Python to ruff (see [`.prettierignore`](../.prettierignore)). |

Run one package only with a filter, for example `pnpm --filter @gapwise/shared test`.

The Python matcher service is not part of the pnpm workspace. In `services/matcher`, with its virtual environment active (see its [README](../services/matcher/README.md)):

| Command | What it does |
| --- | --- |
| `ruff check .` | Lint (rules E, W, F, I, B, UP, SIM; config in `pyproject.toml`). |
| `ruff format --check .` | Checks formatting; `ruff format .` fixes it. |

## Documentation checks

Every Markdown file in the repository is checked by the GitHub Actions workflow [`.github/workflows/docs.yml`](../.github/workflows/docs.yml).

### What runs in CI, and when

| Job | What it checks | When it runs | Tool |
| --- | --- | --- | --- |
| `markdown-lint` | Markdown style, using the rules in [`.markdownlint-cli2.jsonc`](../.markdownlint-cli2.jsonc) | Every pull request; pushes to `main` that change docs or the checks | markdownlint-cli2 |
| `links-internal` | Every relative link and heading anchor (`#section`) resolves. Offline: no network calls | Every pull request; pushes to `main` that change docs or the checks | lychee `--offline` |
| `links-external` | Links to other websites still work | Every Monday at 05:17 UTC, and on manual start (Actions tab → Docs → Run workflow) | lychee |
| `mermaid` | Every Mermaid diagram renders | Every pull request; pushes to `main` that change docs or the checks | mermaid-cli, through [`scripts/check-mermaid.sh`](../scripts/check-mermaid.sh) |

External links are only checked on a schedule, so a website that is down for a moment never blocks a pull request. If the weekly run fails, fix or remove the broken link in a small PR.

Settings for the link checks are in [`lychee.toml`](../lychee.toml): anchors are checked, localhost and private addresses are skipped, `200` and `429` (rate limited) count as OK, and the external run uses a 20-second timeout with 3 retries.

### Run the checks locally

Run every command from the repository root. You need Node.js LTS (for `npx`) and, for lychee, either the lychee binary or Docker.

#### 1. Markdown lint

```bash
npx -y markdownlint-cli2@0.24.2
```

The files and rules come from `.markdownlint-cli2.jsonc`. To fix the simple issues (blank lines, spacing) automatically:

```bash
npx -y markdownlint-cli2@0.24.2 --fix
```

To install it once instead of using `npx`: `npm install --global markdownlint-cli2@0.24.2`, then run `markdownlint-cli2`.

#### 2. Internal links (offline)

With lychee installed (for example `brew install lychee`, `cargo install lychee`, or a binary from the [lychee releases](https://github.com/lycheeverse/lychee/releases)):

```bash
lychee --config lychee.toml --offline './**/*.md'
```

Or with Docker, without installing anything:

```bash
docker run --rm -v "$PWD":/input -w /input lycheeverse/lychee:0.24.2 --config lychee.toml --offline './**/*.md'
```

#### 3. External links (online)

The same commands without `--offline`:

```bash
lychee --config lychee.toml './**/*.md'
docker run --rm -v "$PWD":/input -w /input lycheeverse/lychee:0.24.2 --config lychee.toml './**/*.md'
```

#### 4. Mermaid diagrams

```bash
scripts/check-mermaid.sh
```

The script finds every Markdown file with a Mermaid block and renders it with mermaid-cli (`@mermaid-js/mermaid-cli`, fetched with `npx`; the first run downloads a headless Chrome and takes a few minutes). It prints the file that failed and exits with an error. To install mermaid-cli once instead: `npm install --global @mermaid-js/mermaid-cli@12.2.0`, then the script's `npx` call reuses it.

Mermaid on GitHub: use `flowchart` and `sequenceDiagram` syntax, and no HTML in labels.

### Versions

The local commands use the same versions as CI: markdownlint-cli2 0.24.2 (bundled in `DavidAnson/markdownlint-cli2-action` v25.1.0), lychee 0.24.2, and mermaid-cli 12.2.0. When you update an action in the workflow, update these commands too.
