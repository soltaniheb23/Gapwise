# ADR-006 ISO content: numbers, titles and own summaries only

## Status

Accepted

## Date

2026-12-04

## Deciders

Iheb Soltani (project owner)

## Context

Gapwise maps findings to ISO/IEC 27001:2022 Annex A controls, assesses maturity per control, and uses a matcher service that compares finding text with control descriptions. All of this needs some description of each control.

ISO standards are copyrighted and sold under licence. The Gapwise repository is public. The thesis worked with ISO 27002 text for its k-means experiment; Gapwise must not repeat that in a public repository (charter, section 10).

## Options considered

### Option A: Store the ISO control text in the repository

- Pros: the richest text for mapping and for the matcher.
- Cons: breaks copyright; not allowed in a public repository or a product without a licence.

### Option B: Store only control numbers and titles

- Pros: no copyright problem.
- Cons: titles are short; the matcher has too little text to compare with, and users get no explanation of a control.

### Option C: Store control numbers, titles and our own summaries; let a tenant import its own licensed text later

- Pros: no copyright problem; enough text for the matcher and for users; organisations that own a licence can add the full text to their own data.
- Cons: writing and reviewing 93 summaries in EN and DE takes time; summaries are less precise than the standard.

## Decision

We use **Option C**.

- The repository contains only **control numbers, control titles, theme names and our own summaries** (one to two sentences, in our own words, in EN and DE).
- **No ISO standard text**, copied or translated, in code, seed data, tests, fixtures, documentation or ML training data.
- The matcher service uses only our own summaries ([ADR-004](ADR-004-matcher-service.md)).
- **Later**, a tenant may **import its own licensed text** into **its own organisation's data**. That text stays in the tenant's data in the database and is **never** added to the repository or shared with other organisations.
- The same rule applies to other standards and regulations (for example NIS2): link to the official source, do not copy it.

## Trade-offs

- Summaries take effort to write and must be checked for accidental copying.
- Matching quality may be lower than with the full text; the auditor's review makes up for this.
- An import feature for licensed text is extra work and is not in v1.

## Consequences

- **GRC-7** (control catalogue seed) writes our own EN and DE summaries for all 93 controls and states the source used for numbers and titles in `docs/control-catalogue.md`.
- **GRC-9** (matcher) reads only the summaries exported from the seed.
- **GRC-13** (optional NIS2 mapping) links to the official text instead of storing it.
- **GRC-14** (optional PDF report) contains no ISO standard text.
- The PR template checklist asks for "no ISO standard text" in every PR.
- A licensed-text import is a later ticket (no card yet) and needs its own tenant-isolation tests.

## Related

- [Charter: ISO content rule](../charter.md#10-iso-content-rule)
- [ADR-004 Matcher service](ADR-004-matcher-service.md)
- [ADR-003 Multi-tenancy](ADR-003-multi-tenancy.md) (imported text is tenant data)
- Tickets: GRC-7, GRC-9, GRC-13, GRC-14
