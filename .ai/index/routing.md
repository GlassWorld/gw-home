# ROUTING INDEX

This document is the single source of truth for task routing and HEAVY flow.

## Request Triggers

| Trigger | Action |
|--------|------|
| `##검토` | Write or update a review document under `work/review/` for the requested task |
| `##계획` | Write or update a todo document under `work/todo/` for the requested task |
| `##작업` | Classify the task, load only the needed references, and execute |
| `##커밋` | Review changes and draft the commit message |

## Layer Classification

Classify each task first as `Backend`, `Frontend`, `Full-stack`, or `Doc-ops`.

| Layer | Trigger |
|-------|---------|
| Backend | Controller, Service, Mapper, VO, JVO, DDL, DB |
| Frontend | Page, Component, Composable, Store, Type, UI |
| Full-stack | API integration plus UI work, or endpoint and screen changes together |
| Doc-ops | AI docs, work docs, templates, skills, review or planning system changes |

## Complexity Classification

| Level | Criteria |
|------|------|
| SIMPLE | Single-file change, single layer, no shared rule impact |
| NORMAL | Multiple files inside one area or one document group |
| HEAVY | Shared rule change, index structure change, schema change, cross-domain impact, auth or security change, or full-stack work |

## SIMPLE

- Examples: fix a typo, correct one reference path, update one template field
- Action: inspect the relevant file and implement directly

## NORMAL

- Examples: update one document group, add one index, revise one workflow
- Action:
  1. Read only the relevant files
  2. Select the needed references or skills
  3. Verify compliance with `.ai/CORE_RULES.md`

## HEAVY

- Examples: restructure `.ai` indexes, change shared workflow rules, add a new shared task mode, schema migration, full-stack feature
- Action:
  1. Do not implement immediately
  2. Describe the impact scope first
  3. List files to create or modify
  4. Create or update the review document
  5. Create or update the todo document if implementation work will follow
  6. Wait for user approval before implementation

Warning format:

```text
⚠️ This task is classified as HEAVY.
```

Approval request format:

```text
Review and impact analysis are complete. Would you like to continue?
```

## Routing Checklist

- Does it change DB schema -> `HEAVY`
- Does it affect more than one domain -> `HEAVY`
- Does it change shared modules or shared rules -> `HEAVY`
- Does it require both backend and frontend changes -> `HEAVY`
- Does it change `.ai` entry or index structure -> `HEAVY`
- Does it modify multiple files in one area -> `NORMAL`
- Does it modify only one file -> `SIMPLE`

## Skill Selection

After classification, select the needed skill or reference from `.ai/index/skills.md`.

```text
LAYER: backend | frontend | common | doc-ops
SKILL: {skill-name}
DOMAIN: {domain}
INPUT: {task}
```

## Verification Before Completion

Apply these checks to the changed behavior after implementation, regardless of complexity. Use targeted tests first; do not add implementation-mirroring tests for simple documentation edits.

| Change | Verification |
|--------|--------------|
| Backend | Run affected Gradle module tests; use `./gradlew :gw-home-api:test` for API changes and the affected share/infra-db module tests when those modules change. Use `--tests` to target relevant tests when appropriate. On Windows use `.\gradlew.bat`. |
| Frontend | From `gw-home-ui`, run `npm run typecheck` and `npm run build`. For visible behavior changes, also check affected states and viewports using `docs/frontend/frontend-rules.md`. |
| API integration | Check request/response names, nullability, UUID identifiers, and wire-to-model conversion against the actual DTO/composable; verify representative success, error, empty, and paging behavior where applicable. |
| DB / DDL | Complete the [DB change checklist](../../docs/backend/database.md#db-변경-체크리스트); record SQL validation separately from target DB application. |
| Docs / skills | Check changed relative links and anchors, referenced files and commands, example consistency with implementation, and skill frontmatter. Run an available skill validator for changed skills. App tests are unnecessary for prose-only edits. |

- Run `git diff --check` on the changed files.
- Record command or inspection, scope, result, and any unrun check with its reason in the related work document or final report. Do not claim an unrun check passed.
- Keep implementation, verification, deployment, and target DB application statuses distinct. Existing user changes outside the task are not part of the completion claim.
