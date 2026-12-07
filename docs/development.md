# Development guide

This guide grows with the project. It covers the local setup with Docker Compose, the database roles, the code checks and the documentation checks. Prerequisites are in the [README](../README.md#getting-started).

## Local setup

PostgreSQL runs in Docker Compose ([`docker-compose.yml`](../docker-compose.yml)). The API and the web app run on your machine with `pnpm dev`, with hot reload, and connect to it. The matcher container is added in GRC-9.

You need, besides Node.js and pnpm from the README: **Docker** with the **Compose plugin** (`docker compose version` must work).

From a fresh clone, run these five commands from the repository root:

```bash
corepack enable && pnpm install
for dir in . apps/api apps/web services/matcher; do cp "$dir/.env.example" "$dir/.env"; done
pnpm db:up
pnpm db:check
pnpm dev
```

1. Installs the dependencies.
2. Creates the four `.env` files from their examples. The example values work together as they are. They are for your machine only; `.env` files are never committed.
3. Starts PostgreSQL 16 on `127.0.0.1:5432` and waits until it is healthy. The first start creates the roles and the databases (see [below](#database-roles-and-why)).
4. Checks that the roles and databases are set up safely. Every line must say `PASS`.
5. Starts every package that has a `dev` script. Today none has one, so it exits at once: the API gets its `dev` script in GRC-8 and the web app in GRC-10.

`pnpm db:down` stops PostgreSQL and keeps the data. `pnpm db:up` starts it again.

### Environment files

| File | Used by | Variables |
| --- | --- | --- |
| [`.env.example`](../.env.example) | Docker Compose and the `db:*` scripts | Port, bootstrap superuser, passwords of the two Gapwise roles |
| [`apps/api/.env.example`](../apps/api/.env.example) | The API | Database URLs, CORS, session secret, matcher URL, secret and timeout |
| [`apps/web/.env.example`](../apps/web/.env.example) | The web app (Vite) | API URL, default language |
| [`services/matcher/.env.example`](../services/matcher/.env.example) | The matcher | Shared secret, port, log level |

Each example file has a comment for every variable: what it is, whether it is required, and its default.

The API and the matcher **refuse to start** when a required variable is missing or invalid. The check is fail-fast config validation: it lists every bad variable by name, and never prints a value, because some are secrets.

- API: [`apps/api/src/config/env.ts`](../apps/api/src/config/env.ts) (zod). `loadEnv()` returns the typed config or throws.
- Matcher: [`services/matcher/src/matcher/settings.py`](../services/matcher/src/matcher/settings.py) (pydantic-settings). `load_settings()` returns the settings or raises.

GRC-8 and GRC-9 call these at startup. Some values must match across files: the passwords and the port in the root `.env` appear in `DATABASE_URL` and `MIGRATION_DATABASE_URL` in `apps/api/.env`, and `MATCHER_SHARED_SECRET` is the same in `apps/api/.env` and `services/matcher/.env`.

## Reset the database

```bash
pnpm db:reset
```

It asks for confirmation, then:

1. stops PostgreSQL and deletes the volume `gapwise-pgdata` (all local data);
2. starts PostgreSQL again, which runs the init scripts in [`infra/postgres/init`](../infra/postgres/init) and creates the roles and databases;
3. runs `pnpm db:check`;
4. runs the migrate step and the seed step. Today they only print "No migrations yet: added in GRC-7." and "No seed yet: added in GRC-7.".

Use `pnpm db:reset --yes` to skip the question (for example in a script).

Reset after you change the root `.env` passwords or the init scripts: the init scripts only run when the volume is empty.

## Database roles and why

Row-level security (RLS) keeps each organisation's data apart ([ADR-003](decisions/ADR-003-multi-tenancy.md), [data model, section 5](data-model.md#5-multi-tenancy-and-rls)). PostgreSQL skips RLS for superusers, for roles with `BYPASSRLS`, and for table owners (unless RLS is forced). So Gapwise uses three roles locally:

| Role | Attributes | Used by |
| --- | --- | --- |
| Bootstrap superuser (`POSTGRES_USER`, default `postgres`) | `SUPERUSER` | Only the init scripts and `pnpm db:check`. Never the API, never the migrations. |
| `gapwise_owner` | `LOGIN`, `NOSUPERUSER`, `BYPASSRLS`, `CREATEDB` | Migrations and seeds only (`MIGRATION_DATABASE_URL`). Owns the databases, schema `public` and every object in it. |
| `gapwise_app` | `LOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE` | The API at runtime (`DATABASE_URL`). Owns nothing. |

Why `gapwise_owner` has `BYPASSRLS`: tenant tables use `FORCE ROW LEVEL SECURITY`, which applies RLS to the owner too. A data migration (for example `UPDATE finding SET likelihood = likelihood`) runs without `app.org_id`, so without `BYPASSRLS` it would see no rows and silently update 0 rows. The owner is never used by the API, so this does not weaken tenant isolation.

Why `gapwise_owner` has `CREATEDB`: `prisma migrate dev` (GRC-7) creates a temporary shadow database to compare migrations.

What `gapwise_app` may do, set by [`02-databases.sh`](../infra/postgres/init/02-databases.sh) in `gapwise` and `gapwise_test`:

- connect to the database, and use schema `public`; it cannot create anything in it;
- `SELECT, INSERT, UPDATE, DELETE` on tables, `USAGE, SELECT` on sequences and `EXECUTE` on functions, through **default privileges** of `gapwise_owner`: every object a migration creates later gets these grants automatically;
- the table-specific limits (`audit_log`: `SELECT, INSERT` only; `control`: `SELECT` only) are added by the migrations in GRC-7.

The databases: `gapwise` for local development and `gapwise_test` for integration tests (later tickets). Both are owned by `gapwise_owner`.

## Connecting with psql

You do not need psql on your machine: the container has it. With the values from the root `.env`:

```bash
# As gapwise_app (what the API sees: RLS applies)
docker compose exec postgres sh -c 'PGPASSWORD="$GAPWISE_APP_PASSWORD" psql -h 127.0.0.1 -U gapwise_app -d gapwise'

# As gapwise_owner (what the migrations see)
docker compose exec postgres sh -c 'PGPASSWORD="$GAPWISE_OWNER_PASSWORD" psql -h 127.0.0.1 -U gapwise_owner -d gapwise'
```

With psql (or a GUI client) installed on your machine, use the URLs from `apps/api/.env`:

```bash
psql "postgresql://gapwise_app:change-me-app-password@localhost:5432/gapwise"
psql "postgresql://gapwise_owner:change-me-owner-password@localhost:5432/gapwise"
```

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `pnpm db:up` fails with "port is already allocated" or "address already in use" | Another PostgreSQL uses port 5432. Set `POSTGRES_PORT=5433` in the root `.env`, change `5432` to `5433` in both URLs in `apps/api/.env`, and run `pnpm db:up` again. |
| A change to the root `.env` passwords or to `infra/postgres/init` has no effect, or `pnpm db:check` fails on "can connect" | The init scripts only run when the volume is created. Run `pnpm db:reset`. |
| `required variable POSTGRES_USER is missing a value` | There is no root `.env`. Run `cp .env.example .env`. |
| `PostgreSQL did not become healthy` | Read the logs with `docker compose logs postgres`. An error in an init script stops the container; fix it and run `pnpm db:reset`. |
| `Invalid API environment` or `Invalid matcher settings` at startup | The message names each bad variable. Compare your `.env` with its `.env.example`. |

## What later tickets add

- **GRC-7:** the Prisma schema, the first migration and the control catalogue seed. `pnpm db:reset` then runs `prisma migrate reset` (or `deploy`) and the seed as `gapwise_owner`, and the migrations add the table-specific grants.
- **GRC-8:** the NestJS API with a `dev` script (hot reload). It calls `loadEnv()` at startup and connects as `gapwise_app`.
- **GRC-9:** the FastAPI matcher and its Dockerfile. It enables the `matcher` service in `docker-compose.yml` and calls `load_settings()` at startup.
- **GRC-10:** the React web app with a `dev` script (Vite).

## Code checks

Run every command from the repository root after `pnpm install`. The root scripts run the same script in every TypeScript workspace package (`pnpm -r --if-present`), so a package without that script is skipped. Code CI that runs these on every pull request comes in GRC-11.

| Command | What it does |
| --- | --- |
| `pnpm lint` | ESLint with type-aware rules (typescript-eslint) in every TypeScript package; config in [`eslint.config.mjs`](../eslint.config.mjs). |
| `pnpm typecheck` | `tsc --noEmit` in every TypeScript package; all extend [`tsconfig.base.json`](../tsconfig.base.json) (`strict` and extra strictness flags). |
| `pnpm test` | Vitest in every package that has tests: `@gapwise/shared` (its tests also check that its enum lists match the [data model](data-model.md#4-enums)) and `@gapwise/api` (environment validation). |
| `pnpm build` | Builds every package that has a build step (today `@gapwise/shared` to `dist/`). |
| `pnpm format:check` | Prettier checks the whole repository; `pnpm format` fixes it. Markdown is left to markdownlint and Python to ruff (see [`.prettierignore`](../.prettierignore)). |

Run one package only with a filter, for example `pnpm --filter @gapwise/shared test`.

The Python matcher service is not part of the pnpm workspace. In `services/matcher`, with its virtual environment active (see its [README](../services/matcher/README.md)):

| Command | What it does |
| --- | --- |
| `ruff check .` | Lint (rules E, W, F, I, B, UP, SIM; config in `pyproject.toml`). |
| `ruff format --check .` | Checks formatting; `ruff format .` fixes it. |
| `pytest` | Runs the tests in `tests/` (today the settings validation). |

The shell scripts in `scripts/` and `infra/postgres/init/` are checked with [ShellCheck](https://www.shellcheck.net/): `shellcheck -x scripts/*.sh infra/postgres/init/*.sh`, or without installing it: `docker run --rm -v "$PWD":/mnt -w /mnt koalaman/shellcheck:stable -x scripts/*.sh infra/postgres/init/*.sh`.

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
