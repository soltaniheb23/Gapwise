# @gapwise/api

The NestJS GraphQL API of Gapwise ([ADR-001](../../docs/decisions/ADR-001-graphql-nestjs.md), [ADR-002](../../docs/decisions/ADR-002-orm.md)).

**Status: placeholder.** This package proves the workspace setup (TypeScript, ESLint, the link to `@gapwise/shared`) and holds the environment validation. The real app comes in **GRC-8 "NestJS GraphQL API skeleton"**.

## Environment

Copy [`.env.example`](.env.example) to `.env`; every variable has a comment. [`src/config/env.ts`](src/config/env.ts) validates them with zod: `loadEnv()` returns the typed config, or throws one error that names every missing or invalid variable (never its value). GRC-8 calls it at startup, so the API refuses to start with a bad environment. See [Local setup](../../docs/development.md#local-setup).

## Checks

```bash
pnpm --filter @gapwise/api typecheck
pnpm --filter @gapwise/api lint
pnpm --filter @gapwise/api test
```
