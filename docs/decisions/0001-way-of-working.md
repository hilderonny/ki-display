# 0001 – Way of working

- **Status:** accepted
- **Date:** 2026-12-16
- **Note:** process structure (status, plans, skills, assumptions) refined by 0023.

## Context
The user works exclusively with Claude Code on the web in this repo. Claude has no access to VPS and Pis.

## Decision
- Development and documentation only through this repo.
- Concepts and decisions are documented in the repo (`docs/`).
- The user sets up VPS and Pis manually following step-by-step guides written by Claude, reports results/errors; Claude fixes the guide and keeps the actual state in `docs/operations.md`.

## Rationale
Traceability across sessions (each new session starts without memory), no remote infrastructure access for Claude, guides get validated by real runs.

## Alternatives
- Claude sets up via SSH: would require credentials in the cloud session.
- Automation via Ansible/cloud-init: possible later once steps are stable.
