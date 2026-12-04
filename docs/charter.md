# Gapwise – Project charter

| | |
| --- | --- |
| Ticket | GRC-2 Project charter, roles and glossary |
| Board | <https://trello.com/b/GwFFzWPV> |
| Status | Planning (Sprint 0) |

Terms in this document are used as defined in the [Glossary](#11-glossary).

## 1. Summary

Gapwise is a multi-tenant web platform for cyber governance, risk and compliance (GRC). It helps IT security consultants and auditors run gap assessments against ISO/IEC 27001:2022 for small and medium-sized organisations: they plan missions, record findings, map each finding to Annex A controls with the help of machine-learning suggestions, and measure maturity per control and per theme. Gapwise also follows the security projects that fix the findings, with tasks, progress and budget, because the thesis it is based on showed that existing GRC tools track this work poorly. It is built as a portfolio project and designed so it could later become a B2B product.

## 2. Background

### The thesis

Gapwise is the rebuild of a Master's thesis:

- **Title:** "Développement d'une plateforme de gouvernance cybernétique"
- **Faculty:** Faculté des Sciences de Tunis
- **Year:** 2022–2023, built during an internship (February–June 2023)
- **Stack:** React, Redux, Ant Design, Bootstrap, Node.js, Express, MongoDB, Mongoose, Python (scikit-learn)

The thesis platform included:

- login and user management with two roles (admin and user);
- missions (name, start date, duration, objectives, and projects as free text);
- audits per mission (type, date, category, reference);
- findings (vulnerability name, description, impacted asset, criticality, priority, and a score from 1 to 4 typed in by the auditor);
- mapping of findings to the families, categories and controls of ISO/IEC 27001:2013 Annex A, with coefficients;
- a maturity score per finding;
- a dashboard;
- a k-means clustering experiment on ISO 27002 text.

### The problem the thesis found

Security work comes from many sources: audits, incidents and security committees, not only from the risk treatment plan. The existing GRC tools studied in the thesis (Fusion and MetricStream) manage these security projects poorly: they do not follow progress per task, and they do not track a budget per task and per project. The thesis also aimed to support a gap assessment against ISO 27001, so that an organisation can see where it stands and what to fix first.

## 3. Goal of Gapwise

Gapwise rebuilds the thesis idea as a modern, multi-tenant platform. It has two goals:

1. **Portfolio project.** Show end-to-end product and engineering work: a clear charter, documented decisions, a typed data model, tests, CI, a deployed staging environment, and a bilingual, responsive interface.
2. **Possible B2B product.** Be designed from the start so it could be sold to IT security consultants and auditors who run ISO 27001 and NIS2 gap assessments for SMEs. This means real tenant isolation, roles per organisation, explainable scores and no copyrighted ISO text.

The name comes from "gap assessment".

## 3a. Planned stack

"—" means the thesis facts in section 2 do not say.

| Layer | Gapwise | Thesis |
| --- | --- | --- |
| Language | TypeScript (strict) for the API, web client and shared package; Python only for the matcher service | JavaScript; Python for the k-means experiment |
| Frontend | React + Vite + TypeScript, Apollo Client | React with Redux |
| UI library | Ant Design 5 only | Ant Design and Bootstrap |
| i18n | react-i18next, English and German | French only |
| API | NestJS with GraphQL (Apollo, code-first); REST only for health and readiness ([ADR-001](decisions/ADR-001-graphql-nestjs.md)) | REST with Node.js and Express |
| Database | PostgreSQL 16, shared database with row-level security ([ADR-003](decisions/ADR-003-multi-tenancy.md)) | MongoDB |
| Database access | Prisma ([ADR-002](decisions/ADR-002-orm.md)) | Mongoose |
| Validation | zod (TypeScript), pydantic (Python) | — |
| Auth | Server-side sessions stored in PostgreSQL, httpOnly cookie ([ADR-005](decisions/ADR-005-auth.md)) | Login with admin and user roles |
| ML | Python FastAPI matcher service with multilingual text embeddings; k-means as baseline ([ADR-004](decisions/ADR-004-matcher-service.md)) | Python (scikit-learn), k-means |
| Tests | Jest (API), Vitest + Testing Library (web), pytest (matcher), later Playwright (end to end) | — |
| Monorepo | pnpm workspaces | — |
| Local setup | Docker Compose | — |
| CI | GitHub Actions | — |
| Hosting | To be decided before Sprint 1; client and API on the same site | — |

More detail: [architecture overview](architecture.md).

If this table and an ADR disagree, the ADR wins.

## 4. Users and personas

| Persona | Typical role | Device | What they need |
| --- | --- | --- | --- |
| **Auditor / consultant** (main user) | `auditor` | Laptop | Fast data entry during and after interviews: create missions and audits, record findings, confirm the suggested controls, assess maturity, and plan security projects. |
| **Client manager** | `viewer` | Often a tablet | A dashboard they understand in 10 seconds: overall maturity, maturity per theme, open critical findings, overdue tasks. |
| **Task owner** in the client's IT team | `viewer` (owner of tasks) | Laptop or phone | Only "my tasks": see what is assigned to them, when it is due, and update its status. |

The organisation's `admin` is usually the lead consultant or the person who set up the organisation in Gapwise.

## 5. Roles and permissions

Gapwise has three roles. A role is always given **per organisation**, through a membership.

- **`admin`** manages the organisation's users and settings. An `admin` can also do everything an `auditor` can.
- **`auditor`** runs missions, audits, findings, control mapping and maturity assessments, and plans security projects.
- **`viewer`** has read-only access. Typical viewers are the client's management and the audited team.

| Action | `admin` | `auditor` | `viewer` | Note |
| --- | :-: | :-: | :-: | --- |
| Manage users (invite, change role, remove) | ✅ | ❌ | ❌ | Only within the admin's own organisation. |
| Change organisation settings | ✅ | ❌ | ❌ | For example theme weights and "viewers can see budgets". |
| Create mission | ✅ | ✅ | ❌ | Includes adding audits to the mission. |
| Record finding | ✅ | ✅ | ❌ | The risk score is calculated from likelihood and impact. |
| Confirm control mapping | ✅ | ✅ | ❌ | Confirm or reject the suggested controls, or add a control by hand. |
| Assess maturity | ✅ | ✅ | ❌ | Not possible once the mission is closed (frozen). |
| Create security project | ✅ | ✅ | ❌ | Includes adding and editing its tasks. |
| Update own task status | ✅ | ✅ | ✅ | A `viewer` may change the status of a task they own, and nothing else. `admin` and `auditor` can update any task. |
| See budgets | ✅ | ✅ | ❌ | A `viewer` sees budgets only if the organisation turns on "viewers can see budgets" (off by default). |
| View dashboard | ✅ | ✅ | ✅ | Only for the organisation that is currently selected. |

**Task owners with the `viewer` role.** A task owner in the client's IT team usually has the `viewer` role. They may still update the status of **their own** tasks, so the audited team can report progress without getting write access to anything else.

**Membership in several organisations.** One user account can belong to several organisations, with a different role in each (for example `auditor` for one client and `viewer` in another). The user picks the organisation they work in, and every query only returns data from that organisation.

## 6. Scope v1 (MoSCoW)

All epics live on the Trello board: <https://trello.com/b/GwFFzWPV>. Ticket ids (GRC-n) refer to cards on that board.

### Must

| Item | Epic |
| --- | --- |
| Charter, architecture and decision records, data model, monorepo, local development with Docker Compose, NestJS GraphQL API skeleton (GRC-2 to GRC-6, GRC-8) | [E1 Foundation](https://trello.com/b/GwFFzWPV) |
| Login, organisations, memberships with one role per organisation (`admin`, `auditor`, `viewer`), switching between organisations, tenant isolation on every query | [E2 Auth, roles and tenancy](https://trello.com/b/GwFFzWPV) |
| Missions (name, objectives, scope, start and end date, status) and audits per mission | [E3 Missions and audits](https://trello.com/b/GwFFzWPV) |
| Findings with likelihood (1–4) × impact (1–4) = risk score (1–16), calculated by the API; severity derived from the risk score; status | [E4 Findings](https://trello.com/b/GwFFzWPV) |
| ISO/IEC 27001:2022 Annex A catalogue: 93 controls in 4 themes, numbers, titles and our own summaries in EN and DE (GRC-7); matcher service that suggests the top 3 controls for a finding with a similarity score, confirmed or rejected by an auditor (GRC-9 and later) | [E5 Control catalogue and ML matching](https://trello.com/b/GwFFzWPV) |
| Maturity per control per mission: current and target level 0–5, gap, theme averages, weighted overall score, unassessed controls excluded, cap at level 2 for controls with an open high or critical finding, frozen when the mission is closed; maturity dashboard | [E6 Maturity and reports](https://trello.com/b/GwFFzWPV) |
| English and German interface, responsive layout, design based on the thesis frontend (GRC-10, GRC-19) | [E7 i18n and UX](https://trello.com/b/GwFFzWPV) |
| CI with lint, typecheck, tests and coverage for all apps (GRC-11); staging deployment; security basics (rate limits, secure headers, audit log) | [E8 Ops, security and release](https://trello.com/b/GwFFzWPV) |
| Security projects owned by the organisation, linked to findings from several missions (GRC-15); tasks with owner, due date, status and progress (GRC-16) | [E9 Security projects](https://trello.com/b/GwFFzWPV) |

### Should

| Item | Epic |
| --- | --- |
| Clean up the old thesis repository (GRC-1) | [E1 Foundation](https://trello.com/b/GwFFzWPV) |
| k-means as the thesis baseline, compared with the embedding model on the same test set | [E5 Control catalogue and ML matching](https://trello.com/b/GwFFzWPV) |
| Maturity trend across the organisation's closed missions | [E6 Maturity and reports](https://trello.com/b/GwFFzWPV) |
| Wireframes and main user flows (GRC-12); usability test of the main flow with 3 people (GRC-20) | [E7 i18n and UX](https://trello.com/b/GwFFzWPV) |
| Budget per project and per task: planned, spent, forecast in EUR (GRC-17); security projects dashboard (GRC-18) | [E9 Security projects](https://trello.com/b/GwFFzWPV) |

### Could

- NIS2 requirements mapping to ISO/IEC 27001:2022 controls (optional ticket GRC-13, E5).
- PDF gap-assessment report per mission, in EN or DE (optional ticket GRC-14, E6).
- Evidence files attached to a control assessment or a task (no ticket yet).
- A table that maps the thesis's 2013 control numbers to the 2022 numbers (listed as a possible later ticket in GRC-7).

### Won't (this time)

- Billing, subscriptions and plans.
- Single sign-on (SAML, OIDC with company identity providers).
- Native mobile apps (the web app is responsive instead).
- Other currencies than EUR, invoices, approval workflows.
- Email reminders, comments on tasks, subtasks.
- Dark mode and a final logo.

## 7. Out of scope

These are not part of v1, and some may never be:

- **Billing** and any payment handling.
- **SSO** and external identity providers.
- **Other standards or regulations** than ISO/IEC 27001:2022 in v1 (for example ISO 27001:2013, BSI IT-Grundschutz, DORA, SOC 2). NIS2 is only an optional Could item (GRC-13).
- **A mobile app.**
- **Legal advice.** Gapwise supports a self-assessment or a consultant's assessment. It does not certify an organisation and does not decide whether NIS2 applies to a company.
- **Storing ISO standard text** (see [ISO content rule](#10-iso-content-rule)).
- **Risk management beyond findings**, such as a full asset inventory or a risk register with treatment plans.

## 8. Success measures

### For the portfolio

- The main flow works end to end on staging: create a mission → add an audit → record a finding → confirm the suggested controls → assess maturity → create a security project with tasks → see the dashboard.
- CI is green on `main`, with at least 80% test coverage for the API and the matcher service.
- The EN and DE translations are complete (a test fails on missing keys).
- A usability test of the main flow with 3 people is done and its results are turned into tickets (GRC-20).
- Every major decision has a decision record (GRC-3).
- Tenant isolation is covered by tests in every module.

### For a possible product

- 5–10 interviews with IT security consultants or auditors after Sprint 1.
- At least 3 of them say they would try Gapwise on a real gap assessment.
- The interviews name the features that would make them pay (for example the PDF report or NIS2 mapping), and these change the backlog.

## 9. What changed since the thesis

| Topic | Thesis | Gapwise | Why |
| --- | --- | --- | --- |
| Control catalogue | ISO/IEC 27001:2013 Annex A (families, categories, controls) | ISO/IEC 27001:2022 Annex A: 93 controls in 4 themes (organizational, people, physical, technological) | The 2013 version has been replaced; certifications now use 2022. |
| Database | MongoDB with Mongoose | PostgreSQL | Relational data (missions, audits, findings, controls, projects) with real types, constraints and row-level security for tenant isolation. |
| API | REST with Express | GraphQL with NestJS | One typed schema for the client, fewer round trips for nested screens, and a clear module structure. |
| Language | JavaScript | TypeScript everywhere (Python only in the matcher service) | Type safety from the database to the UI, and shared types between API and client. |
| Control mapping | k-means clusters on ISO 27002 text | Multilingual text embeddings suggest the top 3 controls with a similarity score; an auditor confirms or rejects; k-means kept only as a baseline | Suggestions must be explainable and reviewed by a person; clusters could not be explained to an auditor. |
| ML integration | Python script started from Node on each request | Separate Python FastAPI matcher service with a fixed contract | The API and the ML can change and scale separately. |
| Tenancy | One company | Multi-tenant: many organisations, one user can belong to several with a different role in each | Consultants work for many clients; a product needs strict tenant isolation. |
| Roles | admin and user | `admin`, `auditor`, `viewer`, per organisation | Matches how consultants, client managers and client IT teams work. |
| Interface language | French | English and German | Target market is consultants in German-speaking countries and international teams. |
| Finding score | Score 1–4 typed in by the auditor | Likelihood 1–4 × impact 1–4 = risk score 1–16, calculated, never typed in (aligned with the 4×4 matrix of BSI-Standard 200-3) | A calculated score is consistent between auditors and can be explained. |
| Maturity | Maturity score per finding, with a fixed divisor of 14 | Maturity level per control per mission (current and target 0–5, gap), theme averages and a weighted overall score, using assessed controls only | Maturity belongs to a control, not to a finding; a fixed divisor counts unassessed controls as 0 and distorts the score. |
| Security projects | Projects as free text on a mission | Security projects owned by the organisation, linked to findings from several missions, with tasks, progress and budget | This is the gap the thesis found in existing GRC tools. |
| UI library | Bootstrap and Ant Design | Ant Design 5 only | One design system, consistent components and built-in EN/DE locales. |

## 10. ISO content rule

**The Gapwise repository never contains ISO standard text.**

Allowed:

- control numbers (for example `5.1`, `8.34`);
- control titles;
- theme names;
- our own short summaries of each control, written in our own words in EN and DE.

Not allowed:

- copied or translated text of ISO/IEC 27001, ISO/IEC 27002 or any other ISO standard, in code, seed data, tests, fixtures, documentation or ML training data.

**Why:** ISO standards are copyrighted and sold under licence. Copying their text into a public repository is not allowed. Our own summaries are enough for mapping, maturity and the matcher service. Later, a tenant may import its own licensed text into its own organisation; that text would stay in the tenant's data and never in the repository.

The same rule applies to other standards and regulations (for example NIS2): link to the official source, do not copy it.

## 11. Glossary

The English term is the one used in this charter, in the code and in the English interface. The German term is used in the German interface. The French column gives the term used in the thesis; terms marked † did not exist in the thesis (checked against section 2), and the French is only a translation aid. Unmarked terms name something the thesis had, even where Gapwise changes its meaning (for example theme and theme weight).

| English | Deutsch | Français (thesis) | Definition |
| --- | --- | --- | --- |
| Organisation (tenant) | Organisation (Mandant) | Entreprise † | A client or company that uses Gapwise. All its data is isolated from other organisations. Users join it through a membership with one role. |
| Mission | Mission (Prüfauftrag) | Mission | An assessment engagement for one organisation, with objectives, scope, a start and end date, and a status. Maturity is assessed per mission. |
| Audit | Audit | Audit | One audit within a mission (for example a technical or organisational audit), with a type, scope, date and status. Findings are recorded per audit. |
| Finding | Feststellung | Constat | A weakness or non-conformity found during an audit, with a description, the impacted asset, likelihood, impact, risk score, severity and status. |
| Control | Control (Anhang-A-Maßnahme) | Contrôle | One of the 93 controls in ISO/IEC 27001:2022 Annex A, stored as number, title and our own summary. |
| Theme | Thema | Famille (2013) | One of the 4 groups of Annex A controls in the 2022 version: organizational, people, physical, technological. The thesis used the 2013 families and categories instead. |
| Mapping | Zuordnung | Mapping | The link between a finding and one or more controls. A mapping is either suggested by the matcher service or added by hand, and only counts once an auditor confirms it. |
| Maturity level | Reifegrad | Niveau de maturité † | A level from 0 to 5 for one control in one mission: 0 non-existent, 1 initial, 2 repeatable, 3 defined, 4 managed, 5 optimised. |
| Current level | Ist-Reifegrad | Niveau actuel † | The maturity level a control has today, as assessed by an auditor. |
| Target level | Ziel-Reifegrad | Niveau cible † | The maturity level the organisation wants to reach for a control. |
| Gap | Lücke | Écart † | Target level − current level for a control. |
| Maturity score | Reifegradwert | Score de maturité | The average maturity of a theme (its assessed controls), or the weighted average of the themes for the whole mission. Unassessed controls are excluded. In the thesis, it was a score per finding. |
| Theme weight | Themengewichtung | Coefficient | The weight of a theme in the overall maturity score, set per organisation (equal by default). It replaces the thesis's coefficients. |
| Likelihood | Eintrittswahrscheinlichkeit | Probabilité † | How likely it is that a finding leads to an incident, on a scale from 1 to 4. |
| Impact | Auswirkung | Impact † | How much damage an incident caused by the finding would do, on a scale from 1 to 4. |
| Risk score | Risikowert | Score | Likelihood × impact, from 1 to 16, calculated by the API and never typed in. In the thesis, the auditor typed a score from 1 to 4. |
| Severity | Schweregrad | Criticité | The band of a risk score: low, medium, high or critical. Open high or critical findings cap the maturity level of their controls at 2. |
| Security project | Sicherheitsprojekt | Projet | A piece of security work owned by the organisation, with a source (finding, incident, committee or other), an owner, dates, a status and a budget. It can cover findings from several missions. In the thesis, projects were free text on a mission. |
| Task | Aufgabe | Tâche † | One step of a security project, with an owner, a due date and a status. The progress of a project is calculated from its tasks. |
| Remediation action | Behebungsmaßnahme | Action de remédiation † | A concrete action that fixes a finding. In Gapwise, a remediation action is a task in a security project linked to that finding. |
| Evidence | Nachweis | Preuve † | Proof that a control is in place or that a remediation action is done, for example a policy, a screenshot or a configuration export. In v1 it is referenced in the assessment comment; file uploads are a Could item. |
