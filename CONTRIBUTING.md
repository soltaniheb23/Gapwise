# Contributing to Gapwise

Gapwise is built ticket by ticket from the Trello board <https://trello.com/b/GwFFzWPV>. This page explains the workflow, the commit style, the checks to run before a pull request, and the repository settings that protect `main`.

## Workflow

One Trello ticket → one branch → one pull request.

1. **Pick a ticket** from the board (for example GRC-8). Move it to "In Progress".
2. **Create a branch from the latest `main`:**

   ```bash
   git checkout main
   git pull
   git checkout -b feature/GRC-8-api-skeleton
   ```

   The branch name is `feature/GRC-X-short-name`: the ticket id, then two to four words in lowercase with hyphens.
3. **Commit in small steps** with [Conventional Commits](#commit-messages).
4. **Run the checks locally** (see [below](#checks-before-a-pull-request)).
5. **Open one pull request** into `main`. Fill in the [pull request template](.github/pull_request_template.md) section by section: Trello card, summary, what changed, acceptance criteria, how it was tested, screenshots, checklist, concepts for the handbook, follow-ups. Move the ticket to "In Review".
6. **Review:** every acceptance criterion is checked; CI must be green.
7. **Merge** into `main` (only through the pull request), delete the branch, and move the ticket on.

Never push directly to `main`.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`. The scope is the ticket id. The summary is in the imperative ("add", not "added"), lowercase, without a final full stop.

| Type | Use it for | Example |
| --- | --- | --- |
| `feat` | A new feature | `feat(GRC-8): add controls query` |
| `fix` | A bug fix | `fix(GRC-16): count cancelled tasks out of progress` |
| `docs` | Documentation only | `docs(GRC-4): add data model overview and ER diagram` |
| `chore` | Tooling, dependencies, repository files | `chore(GRC-5): add pnpm workspace and root scripts` |
| `ci` | CI workflows and their config | `ci(GRC-11): add api job with PostgreSQL service` |
| `test` | Adding or fixing tests only | `test(GRC-15): add tenant isolation test for projects` |
| `refactor` | Code change that does not change behaviour | `refactor(GRC-8): extract error formatter` |

Add a body when the reason for a change is not obvious from the summary.

## Checks before a pull request

Run these from the repository root (setup: see [Getting started in the README](README.md#getting-started)):

```bash
pnpm lint          # ESLint (type-aware) in every TypeScript package
pnpm typecheck     # tsc --noEmit in every TypeScript package
pnpm test          # Vitest in every package that has tests
pnpm build         # builds every package that has a build step
pnpm format:check  # Prettier on the whole repository (use `pnpm format` to fix)
```

For the Python matcher service:

```bash
cd services/matcher
ruff check .
ruff format --check .
pytest
```

If you changed `docker-compose.yml`, `infra/postgres/init` or the `db:*` scripts, also run `pnpm db:reset --yes` (it runs `pnpm db:check`) and ShellCheck on the scripts (see [docs/development.md](docs/development.md#code-checks)).

For documentation changes, also run the docs checks (markdownlint, link check, Mermaid). They are described in [docs/development.md](docs/development.md#documentation-checks).

## Rules that apply to every change

- **ISO content rule:** the repository never contains ISO standard text, only control numbers, titles and our own summaries. See the [charter, section 10](docs/charter.md#10-iso-content-rule) and [ADR-006](docs/decisions/ADR-006-iso-content.md).
- **No secrets and no real `.env` files.** Only `.env.example` files are committed.
- **No personal data** in code, tests, fixtures, logs or docs.
- **Terms** follow the [glossary](docs/charter.md#11-glossary).
- **Decisions:** if a change goes against an ADR, write a new ADR first ([docs/decisions](docs/decisions/README.md)).

## Branch protection on `main`

These are GitHub settings that the repository owner sets by hand (Settings → Branches → Add branch ruleset, or "Add classic branch protection rule", for the branch `main`):

| Setting | Value |
| --- | --- |
| Require a pull request before merging | On |
| Required approvals | 0 while there is one developer (the PR and its checks are still required); 1 once there is a second reviewer |
| Dismiss stale approvals when new commits are pushed | On |
| Require status checks to pass before merging | On |
| Required status checks | `Markdown lint`, `Internal links`, `Mermaid diagrams` (docs workflow); later the code CI jobs from GRC-11 |
| Require branches to be up to date before merging | On |
| Require conversation resolution before merging | On |
| Allow force pushes | Off |
| Allow deletions | Off |
| Do not allow bypassing the above settings (include administrators) | On |
