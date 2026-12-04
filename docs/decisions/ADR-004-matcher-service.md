# ADR-004 Matcher service: separate Python FastAPI service

## Status

Accepted

## Date

2026-12-04

## Deciders

Iheb Soltani (project owner)

## Context

In the thesis, findings were mapped to ISO/IEC 27001:2013 controls, and a k-means clustering experiment was run on ISO 27002 text with Python (scikit-learn). The clusters could not be explained to an auditor.

In Gapwise, multilingual text embeddings suggest the **top 3 controls** for a finding with a similarity score; an auditor confirms or rejects each suggestion. k-means is kept only as the thesis baseline for comparison (charter, sections 6 and 9).

Constraints:

- The best embedding and ML tools are in Python.
- The rest of Gapwise is TypeScript ([ADR-001](ADR-001-graphql-nestjs.md), [ADR-002](ADR-002-orm.md)).
- The matcher compares findings with **our own control summaries**, never with ISO standard text ([ADR-006](ADR-006-iso-content.md)).
- Recording a finding must never fail because the ML part is slow or down.

## Options considered

### Option A: Separate Python FastAPI service, called over HTTP by the API

- Pros: full Python ML ecosystem; a fixed, documented contract (OpenAPI from pydantic models); the API and the ML can change, deploy and scale separately; easy to compare models (embeddings vs the k-means baseline) behind the same contract.
- Cons: a second service to build, deploy and monitor; network calls add latency and a failure mode; a second language in the repo.

### Option B: ML inside Node (for example Transformers.js or ONNX Runtime in the API process)

- Pros: one language and one deployment; no network hop.
- Cons: fewer models and tools; model loading and inference block or slow down the API process; memory of the model adds to every API instance; harder to run the thesis k-means baseline for comparison.

### Option C: External hosted embedding API

- Pros: no model hosting.
- Cons: finding texts (client security weaknesses) would be sent to a third party; cost per call; dependency on an external provider. Not acceptable for v1.

## Decision

We use **Option A: a separate Python FastAPI matcher service** in `services/matcher`.

- **Called only by the API**, over HTTP, never by the web client.
- **Authenticated with a shared-secret header**; requests without it are rejected.
- **Timeout** on every call from the API.
- **No database access**: the matcher reads the control summaries from a JSON export of the control catalogue seed (GRC-7) and holds no tenant data.
- **Contract:** input is the finding text, language (`en` or `de`) and `top_k`; output is the model name, the catalogue version and the top-k controls with a similarity score, sorted by score. Input and output are validated with pydantic.
- **Failure handling:** if the matcher is slow or down, the finding is still saved, the API returns it without suggestions, and the auditor maps controls by hand.
- **Suggestions are only suggestions:** they are stored as `suggested` and only count once an auditor confirms them.

## Trade-offs

- Two languages and two toolchains in the monorepo (pnpm and Python tooling).
- One more service to deploy, secure and monitor.
- **Risk: memory.** A multilingual embedding model can need several hundred MB to more than 1 GB of RAM. This may **not fit a free hosting plan**. Mitigations, in order: choose a small multilingual model; pre-compute the embeddings of the 93 control summaries at build time; run the matcher on a plan with enough memory or scale it to zero when idle; as a last resort, fall back to the simple baseline (TF-IDF) behind the same contract.
- Network latency adds to the time until suggestions appear; this is why the call is made after the finding is saved, outside the database transaction.

## Consequences

- **GRC-9** (matcher service skeleton) builds the FastAPI app, `GET /health`, `POST /match`, the contract, the shared-secret check and a simple baseline, with a non-root Dockerfile.
- **GRC-6** (local development) starts the matcher with Docker Compose.
- **GRC-7** exports the control summaries the matcher reads.
- **GRC-11** (CI) runs ruff and pytest for the matcher.
- A Sprint 2 ticket (E5, no card yet) adds the embedding model and an evaluation against the k-means baseline.
- Hosting for staging (open decision) must give the matcher enough memory.

## Related

- [Charter: What changed since the thesis](../charter.md#9-what-changed-since-the-thesis) (k-means → embeddings with auditor review)
- [ADR-006 ISO content](ADR-006-iso-content.md) (the matcher uses only our own summaries)
- [Architecture: Record a finding](../architecture.md#record-a-finding)
- Tickets: GRC-6, GRC-7, GRC-9, GRC-11
