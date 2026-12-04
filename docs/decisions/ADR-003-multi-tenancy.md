# ADR-003 Multi-tenancy: shared database with row-level security

## Status

Accepted

## Date

2026-12-04

## Deciders

Iheb Soltani (project owner)

## Context

The thesis served one company. Gapwise is multi-tenant: one platform, many organisations. One user can belong to several organisations with a different role in each (charter, section 5). Consultants work for many clients, so one organisation's missions, findings, maturity levels and security projects must **never** be visible to another organisation.

Constraints:

- A tenant data leak is the worst possible bug for a GRC product that holds security weaknesses of its clients.
- The project is built by one person, with a small hosting budget, so operations must stay simple.
- The control catalogue (93 Annex A controls) is the same for everyone.

## Options considered

### Option A: Shared database, shared tables, `organization_id` on every tenant table, plus PostgreSQL row-level security (RLS)

- Pros: one schema and one migration path; cheap to host; easy queries across one organisation; RLS gives a second safety net in the database if application code forgets a filter.
- Cons: isolation depends on correct filters and correct policies; one noisy organisation can affect others; deleting one organisation's data needs care.

### Option B: Schema per tenant (one PostgreSQL schema per organisation)

- Pros: stronger separation; easy to drop one organisation.
- Cons: migrations must run once per schema; connection and search-path handling per request is error-prone; the global control catalogue and users who belong to several organisations need cross-schema joins; poor fit with Prisma.

### Option C: Database per tenant

- Pros: strongest separation; per-tenant backups and data location.
- Cons: highest hosting cost and operational work; migrations and monitoring per database; far too heavy for a portfolio project and early product.

## Decision

We use **Option A: a shared database with `organization_id` on every tenant table, and PostgreSQL RLS as a second safety net.**

Rules:

1. Every tenant table has `organization_id NOT NULL` with a foreign key to `organization`.
2. Every index on a tenant table **starts with `organization_id`**.
3. The **control catalogue is global** and has no `organization_id`.
4. Application code always filters by organisation (first safety net). RLS policies compare each row's `organization_id` with `current_setting('app.org_id')` (second safety net). Tables have RLS enabled and forced.
5. **How the tenant is set per request:**
   - The organisation comes from the authenticated user's **session**: the organisation the user selected, checked against their **membership** in the database ([ADR-005](ADR-005-auth.md)).
   - It **never** comes from client input (no header, argument or variable from the client decides the organisation).
   - The API sets it **per transaction** with `SELECT set_config('app.org_id', $1, true)` as the first statement of an interactive transaction, wrapped in one tenancy service or Prisma client extension ([ADR-002](ADR-002-orm.md)).
6. The API connects to PostgreSQL as a role that is **neither superuser nor table owner**, because superusers and table owners bypass RLS (table owners unless RLS is forced). Migrations run with a separate owner role.
7. A record of another organisation is reported as `NOT_FOUND`, never `FORBIDDEN`, so the API does not reveal that it exists ([ADR-001](ADR-001-graphql-nestjs.md)).

## Trade-offs

- Isolation relies on two layers that must both be right: code filters and RLS policies. Tests must cover both.
- RLS adds a little query overhead and makes debugging slightly harder (a missing `app.org_id` returns no rows instead of an error).
- No per-tenant backups or data location; if a customer ever needs that, it would be a new ADR.
- Large organisations share resources with small ones.

## Consequences

- **GRC-4** (data model) adds `organization_id` and the index rule to every tenant table and lists the RLS policies.
- **GRC-6** (local development) creates the API database role without superuser rights and not as table owner.
- **GRC-7**: the `control` table is global.
- **GRC-15 to GRC-18** (security projects, tasks, budget, dashboard) and every other feature ticket include a **tenant isolation test**: another organisation's id gives `NOT_FOUND`. The PR template checklist asks for it.
- The tenancy ticket in Sprint 1 (E2, no card yet) builds the organisation switch, the membership check and an RLS test that runs a query **without** the code filter and proves RLS still blocks other organisations' rows.

## Related

- [ADR-002 ORM](ADR-002-orm.md) (how `set_config` is applied in the same transaction)
- [ADR-005 Auth](ADR-005-auth.md) (where the selected organisation comes from)
- [ADR-001 GraphQL](ADR-001-graphql-nestjs.md) (`NOT_FOUND` error code)
- [Charter: Roles and permissions](../charter.md#5-roles-and-permissions)
- [Architecture: Request lifecycle and tenancy](../architecture.md#request-lifecycle-and-tenancy)
- Tickets: GRC-4, GRC-6, GRC-7, GRC-15 to GRC-18
