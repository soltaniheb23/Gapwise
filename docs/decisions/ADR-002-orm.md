# ADR-002 PostgreSQL ORM: Prisma

## Status

Accepted

## Date

2026-12-04

## Deciders

Iheb Soltani (project owner)

## Context

The thesis used MongoDB with Mongoose. Gapwise uses PostgreSQL 16 with real types, constraints and relations (see the charter, section 9).

The API needs a way to access PostgreSQL from TypeScript that:

- gives **type-safe query results**, so a renamed column breaks the build, not production;
- has a clear **migration workflow** that runs in CI and on staging;
- works with **row-level security (RLS)**: per [ADR-003](ADR-003-multi-tenancy.md), every request that touches tenant data must run `SELECT set_config('app.org_id', <organisation id>, true)` **in the same transaction** as its queries, and this must stay safe with connection pooling;
- lets us write **raw SQL** for what the ORM cannot express (RLS policies, some `CHECK` constraints);
- fits **NestJS**;
- is mature and widely used, including in German job ads (this is also a portfolio project).

## Options considered

### Option A: Prisma

- Pros: very strong typing of query results, including selected fields and relations; simple migrations (`prisma migrate dev` / `prisma migrate deploy`) generated from one schema file; editable SQL migration files; interactive transactions; client extensions to wrap every query in one place; very common with NestJS.
- Cons: the Prisma schema cannot express RLS policies, so they live as raw SQL in migrations; setting a per-transaction variable needs the interactive-transaction pattern; extra generated client and query engine.

### Option B: TypeORM

- Pros: long history with NestJS (official `@nestjs/typeorm` package); decorators on entity classes; supports transactions and raw queries.
- Cons: weaker typing of query-builder results (often `any` or partial types); migrations need more manual work and review; RLS needs the same transaction pattern without a central extension point.

### Option C: Drizzle

- Pros: close to SQL, excellent typing; easy to run `set_config` and queries in one transaction; supports RLS policies in its schema; light at runtime.
- Cons: younger; less common with NestJS (no official module); fewer examples and job ads in Germany.

### Comparison

| Criterion | Prisma | TypeORM | Drizzle |
| --- | --- | --- | --- |
| Type safety of query results | Very strong: result types follow `select` and `include` | Medium: entity types are good, query-builder results are weakly typed | Very strong: types follow the SQL-like query |
| Migration workflow | Generated from the schema file; SQL files can be edited; `migrate deploy` in CI | Generated or hand-written; often needs manual fixes | Generated with drizzle-kit; SQL files can be edited |
| `set_config` in the same transaction as the queries (RLS), safe with connection pooling | Yes, inside an interactive transaction (`$transaction(async (tx) => …)`); can be wrapped once in a client extension | Yes, with a `QueryRunner` or `transaction()` callback; must be repeated or wrapped by hand | Yes, inside `db.transaction(async (tx) => …)`; simple and explicit |
| Raw SQL escape hatch | `$queryRaw` / `$executeRaw` with tagged templates (parameterised); raw SQL in migrations | `query()` and query builder | `sql` template tag, close to SQL everywhere |
| NestJS integration | Common pattern (a `PrismaService`), many examples | Official `@nestjs/typeorm` module | Community packages only |
| Maturity and community | Mature, very large community | Mature, large community, slower development | Younger, fast-growing community |
| How common in German job ads (general impression) | Common in Node.js and NestJS job ads | Common, especially in older NestJS projects | Rare so far |

## Decision

We use **Prisma**.

Reasons: strong type safety of query results, a simple migration workflow (`prisma migrate`), and wide use with NestJS and in German job ads.

### Tenancy transaction pattern

Every request that touches tenant data runs inside an **interactive transaction** whose **first statement** is `SELECT set_config('app.org_id', <organisation id>, true)`. This is wrapped in **one** Prisma client extension (or one tenancy service), so feature code cannot forget it.

Because `set_config(…, true)` has `is_local = true`, the setting only lives until the end of the transaction. When the connection goes back to the pool, the next transaction starts without it, so the pattern is **safe with connection pooling** (also with a pooler in transaction mode).

> **Sketch only, not final code.** Names and details are decided in the tickets that implement it (GRC-8 and the tenancy ticket in Sprint 1).

```ts
// SKETCH: tenancy service that every resolver uses for tenant data.
@Injectable()
export class TenantDb {
  constructor(private readonly prisma: PrismaService) {}

  /** Runs `work` in one transaction with app.org_id set for RLS. */
  async run<T>(
    organizationId: string, // from the session and membership, never from client input
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      // First statement: scope this transaction to one organisation.
      await tx.$executeRaw`SELECT set_config('app.org_id', ${organizationId}, true)`;
      return work(tx);
    });
  }
}

// SKETCH: usage in a resolver or service.
const findings = await tenantDb.run(ctx.organizationId, (tx) =>
  tx.finding.findMany({ where: { auditId }, take: 20 }),
);
```

### Where RLS policies live

RLS policies, `ENABLE ROW LEVEL SECURITY` / `FORCE ROW LEVEL SECURITY` statements, and other database features the Prisma schema cannot express (for example some `CHECK` constraints) are written as **raw SQL inside the Prisma migration files**. They are reviewed like code and run with `prisma migrate deploy`.

```sql
-- SKETCH: part of a Prisma migration file.
ALTER TABLE finding ENABLE ROW LEVEL SECURITY;
ALTER TABLE finding FORCE ROW LEVEL SECURITY;
CREATE POLICY finding_tenant ON finding
  USING (organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid)
  WITH CHECK (organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid);
```

> **Amendment (2026-12-04):** the sketch first used `current_setting('app.org_id', true)::uuid`. After a custom setting has been used once in a pooled connection, it can come back as an empty string instead of `NULL`, and `''::uuid` raises an error. `NULLIF(…, '')` turns the empty string into `NULL`, so a query without an organisation set returns no rows instead of failing. The decision is unchanged. See [data model, section 5](../data-model.md#5-multi-tenancy-and-rls).

### When we would reconsider Drizzle

Drizzle is a valid alternative. We reconsider it (in a new ADR) if Prisma's RLS pattern proves too awkward in practice, for example if interactive transactions per request cause timeouts or performance problems we cannot fix, if the client extension cannot cover all queries reliably, or if raw SQL in migrations becomes hard to keep in sync with the Prisma schema.

## Trade-offs

- RLS policies are not visible in the Prisma schema; a reader must look at the migration SQL. `docs/data-model.md` (GRC-4) must list them.
- Every tenant request runs in an interactive transaction. This adds a little overhead and holds a connection for the duration of the request's database work, so long-running work (for example calling the matcher service) must happen **outside** the transaction.
- Prisma adds a generated client and a build step (`prisma generate`).

## Consequences

- **GRC-4** (data model) writes the Prisma schema design and lists the RLS policies per table.
- **GRC-6** (local development) runs `prisma migrate` in `pnpm db:reset`; the API's database user is not a superuser and not the table owner.
- **GRC-7** (control catalogue seed) is the first migration and seed; the `control` table is global and has no RLS policy.
- **GRC-8** (API skeleton) adds the `PrismaService`.
- The tenancy ticket in Sprint 1 (E2, no card yet) builds the tenancy service or client extension and the tests that prove RLS blocks another organisation's rows.
- Code review rejects any query on tenant data that does not go through the tenancy wrapper.

## Related

- [ADR-003 Multi-tenancy](ADR-003-multi-tenancy.md) (why RLS and `app.org_id`)
- [ADR-005 Auth](ADR-005-auth.md) (sessions are stored in PostgreSQL)
- [Charter: What changed since the thesis](../charter.md#9-what-changed-since-the-thesis) (MongoDB → PostgreSQL)
- [Architecture overview](../architecture.md#request-lifecycle-and-tenancy)
- Tickets: GRC-4, GRC-6, GRC-7, GRC-8
