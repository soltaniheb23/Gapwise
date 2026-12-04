# @gapwise/shared

Shared TypeScript types and constants for Gapwise, used by the API and the web client:

- `ROLES` and `Role`: the membership roles `admin`, `auditor`, `viewer`.
- One `as const` list and one union type per enum in [docs/data-model.md, section 4](../../docs/data-model.md#4-enums), for example `FINDING_STATUSES` and `FindingStatus`.
- Scale bounds: `LIKELIHOOD`, `IMPACT`, `RISK_SCORE`, `MATURITY_LEVEL`.

The severity bands are **not** here: they live in the database function `severity_for_risk_score` ([data model, section 6](../../docs/data-model.md#6-risk-model)).

The tests read `docs/data-model.md` and fail when a list or a bound no longer matches it. Change the data model and this package in the same PR.

```bash
pnpm --filter @gapwise/shared test
pnpm --filter @gapwise/shared build
```
