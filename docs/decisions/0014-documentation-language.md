# 0014 – Documentation language

- **Status:** accepted
- **Date:** 2026-12-16
- **Note:** 0023 adds `docs/spec.md` (German, owner's spec) as exception under `docs/`.

## Context
`docs/` serves Claude's self-organization across sessions. The user queries content via Claude instead of reading docs directly.

## Decision
- English: `CLAUDE.md`, everything under `docs/`, source identifiers, code comments.
- German: `README.md`, all UI text, and Claude's answers/instructions to the user in chat (incl. setup steps handed over from `docs/setup-*.md`).

## Rationale
English is compact and consistent with code; the user gets German where they interact directly.

## Alternatives
- German docs: easier to read directly, but not the intended use; mixes languages with code.
