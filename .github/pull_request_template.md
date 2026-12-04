<!-- Lint exceptions for this template: it starts at "##" because GitHub shows it inside the PR body (MD041), it uses <placeholders> for the author to replace (MD033), and "- " keeps a trailing space so the author can type straight after it (MD009). -->
<!-- markdownlint-disable-file MD009 MD033 MD041 -->
## Trello card

GRC-XX: <card title> · <link to the card>

## Summary

<!-- Two or three sentences: what this PR does and why. -->

## What changed

<!-- Grouped by area. Name the files or folders that matter most. -->
- 

## Acceptance criteria

<!-- Copy every criterion from the card. Tick it, or explain why not. -->
- [ ] 
- [ ] 

## How it was tested

<!-- Commands run and their result, plus manual checks. -->
- [ ] `pnpm lint` / `pnpm typecheck` / `pnpm test`
- [ ] Manual check: <what you clicked or called, and what you saw>

## Screenshots (UI changes only)

<!-- Desktop (1440 px) and mobile (375 px), English and German. -->

| | English | Deutsch |
| --- | --- | --- |
| Desktop | | |
| Mobile | | |

## Checklist

- [ ] Tenant isolation: every new query filters by organisation, and a test proves another organisation's data gives NOT_FOUND
- [ ] Permissions checked for every role (admin, auditor, viewer)
- [ ] Inputs validated; errors use the agreed error codes
- [ ] No ISO standard text, secrets or personal data added
- [ ] All user-facing text is in both `en` and `de`
- [ ] Docs, decision records and the GraphQL schema are updated where needed
- [ ] Tests added or updated; coverage did not drop below 80%

## Concepts for the handbook

<!-- Which concepts did this PR use for the first time? (for example: DataLoader, RLS policy, cursor pagination) -->
- 

## Follow-ups

<!-- Anything found but not done here. Becomes a Trello card or a comment. -->
-
