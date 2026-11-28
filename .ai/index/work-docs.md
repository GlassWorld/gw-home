# WORK DOCS INDEX

This document is the single source of truth for review and todo document rules.

## Document Lifecycle

- Review and todo documents exist to support the user's requested task, not to become standalone deliverables by themselves.
- Review document: `work/review/{domain}/review-{subject}.md`
- Todo document: `work/todo/{domain}/todo-{subject}.md`
- Reuse existing documents when the topic matches
- Completed documents are not moved automatically
- Clean up related documents during `##커밋`

Naming examples:

- `work/review/auth/review-login-policy.md`
- `work/todo/board/todo-board-search.md`

## Output Rules

- `##검토` output: a review document for the requested task with Scope, Summary, Findings or scores, Recommended next actions
- `##계획` output: a todo or plan document for the requested task with Goal, Scope, Current state, Action items, Done criteria
- `##작업` may update code and documents, but should keep work documents aligned with the current scope
- Record verification using [routing criteria](routing.md#verification-before-completion): command or inspection, scope, result, and reasons for unrun checks. Distinguish implementation completion from verification, deployment, and target DB application.

## Template References

- Review template: `work/review/_template.md`
- Todo template: `work/todo/_template.md`

## Commit Cleanup

- During `##커밋`, inspect related review and todo documents
- Keep documents that are still active
- Clean up documents that are complete and clearly tied to the committed scope
