# Gapwise – Architecture overview

Gapwise has three running parts: a **React web client**, a **NestJS GraphQL API** that holds all business rules, and a **Python matcher service** that suggests controls for a finding. All data lives in one **PostgreSQL 16** database shared by all organisations, with tenant isolation enforced twice: by the API and by PostgreSQL row-level security (RLS). The web client only talks to the API; only the API talks to the database and to the matcher service. Every table, column and constraint is described in the [data model](data-model.md).

The reasons behind each choice are in the [decision records](decisions/README.md). If this page and an ADR disagree, the ADR wins. Terms are used as defined in the [charter glossary](charter.md#11-glossary).

## System diagram

```mermaid
flowchart LR
    user["Auditor, client manager or task owner in a browser"]
    web["Web client: React, Vite, TypeScript, Ant Design 5, Apollo Client, EN and DE"]
    api["API: NestJS, GraphQL, code-first, Apollo"]
    db[("PostgreSQL 16: tenant data with RLS, global control catalogue, sessions")]
    matcher["Matcher service: Python FastAPI, no database access"]

    user --> web
    web -->|"GraphQL over HTTPS with session cookie"| api
    api -->|"SQL with RLS, app.org_id set per transaction"| db
    api -->|"HTTP + shared secret, with timeout"| matcher
```

A request flows like this: the browser sends a GraphQL request with the session cookie → the API loads the session and the membership → the API opens a transaction, sets the organisation for RLS, and runs its queries → for a new finding, the API then calls the matcher service and stores its suggestions → the API returns the result.

## API modules

| Module | What it owns |
| --- | --- |
| **Auth and tenancy** | Login, logout and sessions, users, organisations and memberships with roles, the organisation switch, and the tenancy service that sets `app.org_id` for every transaction. |
| **Missions, audits and findings** | Missions, the audits in each mission, and the findings of each audit, including the risk score (likelihood × impact) and severity. |
| **Control catalogue and maturity** | The global ISO/IEC 27001:2022 Annex A catalogue, the mapping between findings and controls (suggested and confirmed), the calls to the matcher service, and maturity levels per control per mission with theme and overall scores. |
| **Security projects** | Security projects owned by the organisation, their links to findings, their tasks with progress, and their budget. |

## Record a finding

```mermaid
sequenceDiagram
    autonumber
    actor A as Auditor
    participant W as Web client
    participant API as GraphQL API
    participant DB as PostgreSQL
    participant M as Matcher service

    A->>W: Fill in the finding form and save
    W->>API: mutation recordFinding with session cookie
    API->>DB: Load session, membership and role
    DB-->>API: Organisation and role auditor
    Note over API: Role check, viewer gets FORBIDDEN
    API->>DB: BEGIN and set_config app.org_id
    Note over API: Validate input with zod, BAD_USER_INPUT on failure
    API->>DB: Insert finding with risk score = likelihood x impact
    API->>DB: COMMIT
    alt Matcher answers within the timeout
        API->>M: POST /match with text, language, top_k 3 and shared secret
        M-->>API: Top 3 controls with similarity scores
        API->>DB: BEGIN, set app.org_id, store suggestions as suggested, COMMIT
        API-->>W: Finding with 3 suggested controls
        W-->>A: Show suggestions to confirm or reject
    else Matcher times out or is down
        API->>M: POST /match
        Note over API,M: Timeout reached, the error is logged
        API-->>W: Finding without suggestions
        W-->>A: Finding saved, map controls by hand
    end
```

Notes:

- The finding is committed **before** the matcher service is called, so a slow or broken matcher never loses a finding and never holds a database transaction open.
- Suggestions are stored as `suggested`. They only count (for maturity, reports and dashboards) after an auditor confirms them.

## Request lifecycle and tenancy

1. **Session.** The browser sends the session cookie. The API loads the session from PostgreSQL. No valid session → `UNAUTHENTICATED`.
2. **Membership.** The session holds the organisation the user selected. The API loads the user's **membership** in that organisation and reads the **role from the database** on every request. No membership → the session's organisation is cleared and the request fails.
3. **Role check.** NestJS guards compare the role with the action (charter, section 5). Not allowed → `FORBIDDEN`.
4. **Organisation per transaction.** Every piece of work on tenant data runs in one transaction whose first statement is `SELECT set_config('app.org_id', <organisation id>, true)`. This is done in one tenancy service, so feature code cannot forget it ([ADR-002](decisions/ADR-002-orm.md)).
5. **RLS.** PostgreSQL policies compare each row's `organization_id` with `current_setting('app.org_id')`. Even if a query forgets its filter, rows of other organisations are not returned ([ADR-003](decisions/ADR-003-multi-tenancy.md)). The tenant tables, the policies and the required tests are listed in the [data model, section 5](data-model.md#5-multi-tenancy-and-rls).

The organisation **never** comes from client input. A record of another organisation gives `NOT_FOUND`.

**Why the API's database role is not a superuser:** PostgreSQL superusers and roles with `BYPASSRLS` skip RLS completely, and table owners skip it unless it is forced. The API therefore connects as a role that is **neither superuser nor table owner**; migrations run with a separate owner role. Otherwise the second safety net would silently do nothing.

## Authentication

Summary of [ADR-005](decisions/ADR-005-auth.md):

1. Server-side sessions stored in PostgreSQL; the browser only gets a random session id in an `httpOnly`, `Secure`, `SameSite=Lax` cookie.
2. The session id is regenerated on login; idle timeout 30 minutes, absolute timeout 12 hours; logout deletes the session.
3. CSRF: `SameSite=Lax` plus Apollo Server's CSRF prevention (JSON content type or a required header).
4. Switching organisation checks the membership on the server; the role is read from the database on each request.
5. The web client and the API must be on the same site, because browsers block cross-site cookies.

## Error handling

All GraphQL errors use one format, with the code in `extensions.code` ([ADR-001](decisions/ADR-001-graphql-nestjs.md)):

| Code | Meaning |
| --- | --- |
| `UNAUTHENTICATED` | No valid session. |
| `FORBIDDEN` | The role does not allow the action. |
| `NOT_FOUND` | The record does not exist or belongs to another organisation. |
| `BAD_USER_INPUT` | Input failed validation (zod in the API, pydantic in the matcher service). |
| `CONFLICT` | The action breaks a business rule or state (for example editing maturity in a closed mission). |
| `INTERNAL` | Unexpected error. |

In production, error responses never contain stack traces, SQL or internal messages; `INTERNAL` errors have a generic message and the details go to the server log with the request id. Logs contain no personal data.

## Health and readiness

The API exposes two REST endpoints:

- `GET /health` (**liveness**): the process is running. Returns `{ status, version }` and never checks dependencies, so a database problem does not cause restarts in a loop.
- `GET /ready` (**readiness**): checks the database and returns `503` when it is down, so the platform stops sending traffic and monitoring raises an alert.

**Lesson from the ClinicDesk incident drill:** ClinicDesk only had a liveness check. During the drill the database was down, but the health check stayed green and hid the outage. Gapwise therefore has a separate readiness check from the start. The matcher service has its own `GET /health`.

## Repository layout

A pnpm workspaces monorepo (set up in GRC-5):

```text
apps/
  api/         NestJS GraphQL API (TypeScript)
  web/         React + Vite web client (TypeScript, Ant Design 5, Apollo Client, react-i18next EN/DE)
services/
  matcher/     Python FastAPI matcher service
packages/
  shared/      Shared TypeScript types and constants (for example roles and statuses)
docs/
  charter.md
  architecture.md
  decisions/   Architecture decision records
```

## Open decisions

| Decision | Constraint | Decided in |
| --- | --- | --- |
| Hosting for staging | The web client and the API must be on the **same site** ([ADR-005](decisions/ADR-005-auth.md)); the matcher service needs enough memory for the model ([ADR-004](decisions/ADR-004-matcher-service.md)). | Before Sprint 1 |
| Password hashing algorithm | argon2id or bcrypt. | The auth ticket (Sprint 1, E2) |

## Decision records

- [ADR-001 GraphQL with NestJS (code-first)](decisions/ADR-001-graphql-nestjs.md)
- [ADR-002 PostgreSQL ORM: Prisma](decisions/ADR-002-orm.md)
- [ADR-003 Multi-tenancy: shared database with row-level security](decisions/ADR-003-multi-tenancy.md)
- [ADR-004 Matcher service: separate Python FastAPI service](decisions/ADR-004-matcher-service.md)
- [ADR-005 Authentication: server-side sessions](decisions/ADR-005-auth.md)
- [ADR-006 ISO content: numbers, titles and own summaries only](decisions/ADR-006-iso-content.md)
- [Index and template](decisions/README.md)
