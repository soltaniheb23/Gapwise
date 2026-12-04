# ADR-001 GraphQL with NestJS (code-first)

## Status

Accepted

## Date

2026-12-04

## Deciders

Iheb Soltani (project owner)

## Context

The thesis used a REST API with Node.js and Express (charter, section 2).

Gapwise screens are nested: a mission detail page shows audits, findings, mapped controls, maturity per theme and security projects. The API must be typed from the database to the client, must enforce tenant isolation and roles in one place, and must be easy to extend module by module (missions, findings, controls, maturity, security projects).

## Options considered

### Option A: REST with Express (as in the thesis)

- Pros: simple and well known; easy HTTP caching; no extra tooling.
- Cons: no structure out of the box; many round trips or custom "include" parameters for nested screens; types between API and client must be kept in sync by hand or with a separate OpenAPI step.

### Option B: REST with NestJS and OpenAPI

- Pros: NestJS gives modules, dependency injection, guards and pipes; OpenAPI can generate a typed client.
- Cons: nested screens still need many endpoints or custom expansion; response shapes are fixed per endpoint, so new screens often need new endpoints.

### Option C: GraphQL with NestJS, schema-first

- Pros: one typed schema; the client asks for exactly the fields a screen needs.
- Cons: the schema (SDL) and the TypeScript resolvers are written separately and can drift apart.

### Option D: GraphQL with NestJS, code-first (Apollo driver)

- Pros: the schema is generated from TypeScript classes and decorators, so types and schema cannot drift; NestJS guards apply to resolvers; the generated `schema.graphql` feeds GraphQL Code Generator for typed client hooks.
- Cons: more concepts to learn (resolvers, field resolvers, DataLoader); HTTP caching does not work out of the box; risk of expensive queries without limits.

## Decision

We use **GraphQL with NestJS, code-first, with the Apollo driver** (Option D).

- **Schema:** generated from TypeScript code. The generated `schema.graphql` is committed, and CI fails if it is out of date.
- **Pagination:** cursor-based, Relay-style connections (`edges`, `node`, `cursor`, `pageInfo { hasNextPage, endCursor }`) with `first` and `after` arguments. No offset paging, because offsets skip or repeat rows when data changes between pages.
- **N+1 queries:** every field resolver that loads related records (for example the audits of a mission, or the mapped controls of a finding) uses a **DataLoader** created per request. DataLoader batches the keys of one request into a single query and caches results only for that request, so data never leaks between users or organisations.
- **Limits:** a query depth limit and a query complexity limit reject expensive queries before they run. A request body size limit applies.
- **Production settings:** introspection and the GraphQL playground are **off in production**.
- **Errors:** one error format for all GraphQL errors, using `extensions.code`:

  | Code | When |
  | --- | --- |
  | `UNAUTHENTICATED` | No valid session. |
  | `FORBIDDEN` | Valid session, but the role does not allow the action. |
  | `NOT_FOUND` | The record does not exist **or belongs to another organisation** (we never reveal which). |
  | `BAD_USER_INPUT` | Input fails validation (zod). |
  | `CONFLICT` | The action breaks a business rule or state (for example editing maturity in a closed mission). |
  | `INTERNAL` | Anything unexpected. The message is generic; no stack trace or SQL is sent in production. |

- **REST only for operations:** `GET /health` (liveness) and `GET /ready` (readiness, checks the database). Everything else goes through GraphQL.
- **Validation:** inputs are validated with zod before any business logic runs.

## Trade-offs

- More concepts than REST: resolvers, DataLoader, complexity limits. This is accepted because it is also learning value for the portfolio.
- HTTP caching of GET requests is not available; Apollo Client's normalised cache on the client is used instead.
- File uploads (for example evidence files, a Could item) are awkward in GraphQL and may need a separate REST endpoint later. That would be a new ADR.
- A badly written resolver can still cause N+1 queries; code review and tests must check for DataLoader use.

## Consequences

- **GRC-8** (API skeleton) sets up the Apollo driver, code-first schema, the committed `schema.graphql`, the error format, the depth and complexity limits, and the first connection query (`controls`).
- **GRC-10** (web client) generates typed hooks from `schema.graphql` with GraphQL Code Generator.
- **GRC-11** (CI) fails when `schema.graphql` is out of date.
- Every feature ticket (missions, audits, findings, maturity, security projects GRC-15 to GRC-18) adds a NestJS module with resolvers, uses DataLoader for related records, and returns only the agreed error codes.
- The PR template asks that "errors use the agreed error codes".

## Related

- [Charter: What changed since the thesis](../charter.md#9-what-changed-since-the-thesis) (REST → GraphQL)
- [ADR-003 Multi-tenancy](ADR-003-multi-tenancy.md) (why `NOT_FOUND` is used for other organisations' data)
- [ADR-005 Auth](ADR-005-auth.md) (CSRF prevention for GraphQL requests)
- [Architecture overview](../architecture.md)
- Tickets: GRC-8, GRC-10, GRC-11
