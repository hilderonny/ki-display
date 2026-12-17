# 0023 – Project structure from `kiprojektvorlage`

- **Status:** accepted
- **Date:** 2026-12-17

## Context
`CLAUDE.md` had grown to over 1100 words with directory tree, setup process and consistency rules; state was spread over `roadmap.md` and `operations.md`; nothing enforced the rules on commit. The owner's template repo `hilderonny/kiprojektvorlage` defines a structure for growing projects.

## Decision
Adopt the template (version 2) completely, with these project specifics:
- `CLAUDE.md` ≤ 400 words with doc map; `docs/status.md` read at every session start; word limits in `docs/meta/limits.json`, enforced by `tests/meta.test.mjs`.
- `docs/concept.md` split into `docs/spec.md` (German, goal, functions, stages, acceptance criteria of open milestones) and `docs/architecture/` topic files; `docs/roadmap.md` replaced by `docs/status.md` (milestones M0–M7) and `docs/archive.md`.
- `plans/` per milestone; skills `/plan-milestone`, `/implement-plan`, `/close-session`, `/change-process`, plus project skill `/setup-guide` (setup feedback loop, deployment verification).
- `npm run check` at the root (meta tests, relay typecheck and tests), pre-commit hook, GitHub Actions, SessionStart hook, `"model": "opus"`.
- `docs/glossary.md`; `docs/meta/consistency.md` lists repeated facts and their checks (replaces `relay/test/docs.test.ts`).
- Decisions stay one file each with context and alternatives (adopted into the template as its decision 0004); new status `assumption` for Claude's small assumptions.
- Kept: `docs/operations.md`, `docs/setup-*.md`, rule to propose options for architecture/technology choices.

## Rationale
Smaller always-loaded text, one place for state, procedures loaded only when used, rules enforced by tests and hooks instead of prose.

## Alternatives
- Core only (lean `CLAUDE.md`, `status.md`, checks): less effort, but no plans or skills.
- Keep the old structure with consistency tests: works, but `CLAUDE.md` keeps growing.
