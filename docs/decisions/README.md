# Architecture decision records

An **architecture decision record (ADR)** is a short document that records one important decision: the problem, the options we looked at, what we chose, and what that choice costs us. ADRs explain *why* Gapwise is built the way it is, so a reviewer, a new contributor or the project owner a year from now does not have to guess.

Rules:

- One decision per file, named `ADR-XXX-short-name.md`, numbered in order.
- An accepted ADR is not rewritten. If a decision changes, write a new ADR and set the old one to "Superseded by ADR-XXX".
- If [`docs/charter.md`](../charter.md) or [`docs/architecture.md`](../architecture.md) and an ADR disagree, the ADR wins.
- Terms are used as defined in the [charter glossary](../charter.md#11-glossary).

## Status values

| Status | Meaning |
| --- | --- |
| Proposed | Written and open for discussion; not yet binding. |
| Accepted | Decided; code must follow it. |
| Superseded by ADR-XXX | Replaced by a later decision; kept for history. |

## Template

```markdown
# ADR-XXX Title

## Status

Proposed | Accepted | Superseded by ADR-XXX

## Date

YYYY-MM-DD

## Deciders

Name (role)

## Context

What problem do we need to solve, and what constraints apply?

## Options considered

### Option A

- Pros: …
- Cons: …
### Option B

- Pros: …
- Cons: …

## Decision

What we chose, stated clearly.

## Trade-offs

What we give up with this choice.

## Consequences

What this means for later tickets (with GRC ticket numbers where known).

## Related

Links to the charter, other ADRs and tickets.
```

## Index

| Number | Title | Status | Date |
| --- | --- | --- | --- |
| [ADR-001](ADR-001-graphql-nestjs.md) | GraphQL with NestJS (code-first) | Accepted | 2026-12-04 |
| [ADR-002](ADR-002-orm.md) | PostgreSQL ORM: Prisma | Accepted | 2026-12-04 |
| [ADR-003](ADR-003-multi-tenancy.md) | Multi-tenancy: shared database with row-level security | Accepted | 2026-12-04 |
| [ADR-004](ADR-004-matcher-service.md) | Matcher service: separate Python FastAPI service | Accepted | 2026-12-04 |
| [ADR-005](ADR-005-auth.md) | Authentication: server-side sessions | Accepted | 2026-12-04 |
| [ADR-006](ADR-006-iso-content.md) | ISO content: numbers, titles and own summaries only | Accepted | 2026-12-04 |
