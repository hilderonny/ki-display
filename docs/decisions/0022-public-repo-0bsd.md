# 0022 – Public repository under 0BSD

- **Status:** accepted
- **Date:** 2026-12-17

## Context
The user wants to publish the repository. 0002 already kept the repo free of secrets with publication in mind.

## Decision
- The repository becomes public; license **0BSD** (BSD Zero Clause), file `LICENSE`, `"license": "0BSD"` in `relay/package.json`.
- `README.md` (German) is the public entry point and must always reflect the current state (see CLAUDE.md working rules).
- The VPS may clone via HTTPS; the existing deploy-key clone keeps working (setup-vps 4.2/4.3).

## Rationale
0BSD is the most permissive option: no attribution requirement, OSI-approved, short.

## Alternatives
- MIT: almost identical, but requires keeping the copyright notice.
- Apache-2.0: patent grant, but longer and more formal.
- Keep private: no sharing.
