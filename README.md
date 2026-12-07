# Gapwise

[![Docs](https://github.com/soltaniheb23/gapwise/actions/workflows/docs.yml/badge.svg)](https://github.com/soltaniheb23/gapwise/actions/workflows/docs.yml)

## What it is

Gapwise is a multi-tenant web platform for cyber governance, risk and compliance (GRC). It helps IT security consultants and auditors run gap assessments against ISO/IEC 27001:2022 for small and medium-sized organisations: they plan missions, record findings, map each finding to Annex A controls with the help of machine-learning suggestions, and measure maturity per control and per theme. Gapwise also follows the security projects that fix the findings, with tasks, progress and budget.

Gapwise is the rebuild of a Master's thesis project ("Développement d'une plateforme de gouvernance cybernétique", Faculté des Sciences de Tunis, 2022–2023). The thesis, the problem it found and what changed since are described in the [charter, section 2](docs/charter.md#2-background) and [section 9](docs/charter.md#9-what-changed-since-the-thesis).

**Status:** planning (Sprint 0)

## Documentation

Read the [project charter](docs/charter.md) for the goal, users, roles, scope and glossary.

- [Architecture overview](docs/architecture.md): the parts of the system, how a request flows, tenancy and authentication.
- [Architecture decision records](docs/decisions/README.md): why each major technical choice was made.
- [Data model](docs/data-model.md): every table, the ER diagram, and the risk, maturity and project rules.
- [Development guide](docs/development.md): local setup with Docker Compose, database roles, and how to run the code checks and the documentation checks.
- [Contributing](CONTRIBUTING.md): workflow, commit messages, checks and branch protection.

## Repository layout

A pnpm workspaces monorepo:

```text
apps/
  api/          @gapwise/api     NestJS GraphQL API (placeholder until GRC-8)
  web/          @gapwise/web     React + Vite web client (placeholder until GRC-10)
packages/
  shared/       @gapwise/shared  Shared TypeScript types and constants: roles, enum values, scale bounds
services/
  matcher/      gapwise-matcher  Python FastAPI matcher service (placeholder until GRC-9; not in the pnpm workspace)
docs/           Charter, architecture, decision records, data model, development guide
infra/          PostgreSQL init scripts (roles and databases) for Docker Compose
scripts/        Helper scripts (db:up, db:check, db:reset, Mermaid check)
```

## Getting started

Prerequisites:

- **Node.js LTS** (version in [`.nvmrc`](.nvmrc)), for example with `nvm install` and `nvm use`.
- **pnpm** through corepack, at the version pinned in `package.json` (`packageManager`). Node.js 25 and newer no longer include corepack, so install it once with `npm install --global corepack@latest`.
- **Python 3.12 or newer** for the matcher service.
- **Docker** with the Compose plugin, for PostgreSQL.

```bash
corepack enable
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

To run Gapwise locally (PostgreSQL in Docker Compose, then `pnpm dev`), follow the five commands in [Local setup](docs/development.md#local-setup). To start again with an empty database: `pnpm db:reset`.

For the matcher service, see [services/matcher/README.md](services/matcher/README.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md): one Trello ticket, one branch `feature/GRC-X-short-name`, one pull request, Conventional Commits.

## Licence

All rights reserved: the source code is published for reading and evaluation only, and may not be copied, modified, distributed or used commercially without written permission (see [LICENSE](LICENSE)).
