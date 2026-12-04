# ADR-005 Authentication: server-side sessions

## Status

Accepted

## Date

2026-12-04

## Deciders

Iheb Soltani (project owner)

## Context

Gapwise holds the security weaknesses of its client organisations, so a stolen login is serious. Users can belong to several organisations with a different role in each and switch between them ([ADR-003](ADR-003-multi-tenancy.md)). Roles can change at any time (an `admin` removes a user, or changes `auditor` to `viewer`), and that change must take effect immediately.

There is one web client and one API (GraphQL). Many different API clients (mobile apps, third-party integrations) are a Won't for v1 (charter, section 6).

Questions to answer: session or JWT, where the token lives in the browser, and how it is refreshed.

ClinicDesk, an earlier project, stored a JWT in `sessionStorage`; its known weakness CD-41 is that any script on the page can read it.

## Options considered

### Option A: Server-side sessions with an httpOnly cookie

- Pros: the browser only holds a random id that scripts cannot read; logout and revocation are immediate (delete the row); the selected organisation is stored on the server; simple.
- Cons: a database lookup per request; cookies need CSRF protection; client and API must be on the same site.

### Option B: Short-lived JWT access token in memory plus a rotating refresh token in an httpOnly cookie

- Pros: stateless checks of the access token; works for many API clients.
- Cons: more moving parts (refresh flow, rotation, reuse detection); revocation only takes effect when the access token expires unless a deny list is added; switching organisation means issuing new tokens; a role stored in the token can be out of date.

### Option C: JWT in `sessionStorage`

- Pros: simple to build; no cookies, so no CSRF.
- Cons: any script on the page (an XSS bug or a compromised dependency) can read and steal the token; revocation is hard; this is ClinicDesk's known weakness CD-41.

### Comparison

| Criterion | (a) Server-side session, httpOnly cookie | (b) JWT in memory + rotating refresh cookie | (c) JWT in `sessionStorage` |
| --- | --- | --- | --- |
| XSS exposure | Low: the session id cannot be read by scripts (an XSS bug can still act as the user while the page is open) | Medium: the access token in memory can be read by injected scripts; the refresh cookie cannot | High: any script can read and send away the token |
| CSRF exposure and protection | Cookie is sent automatically, so CSRF must be handled: SameSite=Lax plus Apollo CSRF prevention | Refresh endpoint needs CSRF protection; API calls with a bearer header are not exposed | Not exposed (no cookie) |
| Logout and revocation | Immediate: delete the session row | Delayed until the access token expires, unless a deny list is added | Hard: the token stays valid until it expires |
| Switching organisation | Server checks the membership and updates the session | New tokens must be issued with the new organisation | New token must be issued |
| Fit with GraphQL | Good: one endpoint, cookie sent with each request; role loaded per request | Good, but refresh logic in the Apollo Client link | Good technically, but insecure |
| Complexity | Low | High | Low |

## Decision

We use **Option A: server-side sessions with an httpOnly cookie.**

- **Cookie:** after login, the browser gets only a **random session id** in a cookie that is `httpOnly`, `Secure` and `SameSite=Lax`.
- **Session store:** sessions are stored in **PostgreSQL** with the user id, the selected organisation id, and the created and last-seen times.
- **Regeneration on login:** the session id is regenerated on login, against session fixation.
- **Timeouts:** idle timeout **30 minutes**, absolute timeout **12 hours**.
- **Logout** deletes the session.
- **CSRF protection:** `SameSite=Lax` plus **Apollo Server's CSRF prevention** (GraphQL requests must have a JSON content type or a required header, so a plain HTML form on another site cannot send them).
- **Switching organisation:** the server checks that the user has a membership in that organisation, then stores it in the session.
- **Role:** always read from the **membership in the database on each request**, never trusted from the client.
- **Passwords:** hashed with a slow algorithm (**argon2id or bcrypt**, chosen in the auth ticket).
- **Refresh strategy:** no tokens to refresh. Each request updates the session's last-seen time (sliding idle timeout) until the absolute timeout ends it.

Rejected: (b) a short-lived JWT plus rotating refresh cookie is more complex, makes revocation harder, and is only worth it for many different API clients, which is a Won't. (c) a JWT in `sessionStorage` is readable by any script on the page (ClinicDesk CD-41).

## Trade-offs

- One extra database read per request (session and membership). Acceptable at our scale; it can be cached briefly later if needed.
- Cookies tie the web client and the API to the **same site**.
- Expired sessions must be cleaned up by a scheduled job or on access.

## Consequences

- **Hosting:** the web client and the API must be on the **same site** (for example `app.gapwise.de` and `api.gapwise.de`, or a proxy that serves `/graphql` from the client's domain), because browsers increasingly block cross-site cookies. This is a condition for the hosting decision (open, see the architecture overview).
- The **auth ticket** in Sprint 1 (E2, no card yet) builds login, logout, the session table, timeouts, session regeneration, the organisation switch and the password hashing choice.
- **GRC-8** (API skeleton) keeps Apollo Server's CSRF prevention on and the CORS allowlist strict.
- **GRC-10** (web client) sends requests with credentials and never stores a token in `localStorage` or `sessionStorage`.
- Tests: session fixation, idle and absolute timeouts, logout, switching to an organisation without membership (refused), and a role change that takes effect on the next request.

## Related

- [ADR-003 Multi-tenancy](ADR-003-multi-tenancy.md) (the selected organisation drives `app.org_id`)
- [ADR-001 GraphQL](ADR-001-graphql-nestjs.md) (`UNAUTHENTICATED`, `FORBIDDEN`)
- [Charter: Roles and permissions](../charter.md#5-roles-and-permissions)
- [Architecture: Authentication](../architecture.md#authentication)
- Tickets: GRC-8, GRC-10
