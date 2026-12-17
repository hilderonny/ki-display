# CLAUDE.md – KI-Display

## Goal
Claude sessions show content on screens at home ("show me the result in the kitchen"). A relay on the owner's VPS is a remote MCP server (`list_displays`, `show_html`, `show_url`, `show_status`, `power`) that pushes content to displays (any browser, Raspberry Pi kiosk). Spec (German, authoritative): `docs/spec.md`.

**Start every session by reading `docs/status.md`.** Read other docs only when the task needs them (doc map below).

## Commands
```
npm run check                        # must be green before a commit (pre-commit hook, CI)
npm --prefix relay run screenshots   # regenerate docs/images/
```

## Roles
- The owner decides goals, scope, technology and everything users see.
- Accepted decisions in `docs/decisions/` are binding.
- Architecture/technology choice: propose 2–3 options with a recommendation; record the owner's choice.
- Small missing detail: smallest sensible assumption, recorded with status `assumption`.
- The owner works only via Claude Code on the web and runs setup guides by hand (`/setup-guide`).

## Workflow
`/plan-milestone` → `/implement-plan` (fresh session) → `/setup-guide` (rollout) → `/close-session` (every session: status, `README.md`, docs in the same commit).

## Rules
- One fact, one place; repeated facts: `docs/meta/consistency.md`.
- `README.md` is the public entry point and always reflects the current state.
- No secrets, IPs, private hostnames or personal data in the repo; use placeholders.
- English: everything Claude reads (code, commits, `docs/`, `plans/`, skills). German: UI, admin CLI output, `README.md`, `docs/spec.md`, chat with the owner. Terms: `docs/glossary.md`.
- Do not build: personal data features, inbound connections to home devices.
- No pull requests unless asked.

## Changing instructions or the process
Before editing this file, `docs/meta/`, `plans/README.md` or `.claude/`: read `docs/meta/authoring.md` and use `/change-process`.

## Doc map
| Question | File |
|---|---|
| What is done, what is next | `docs/status.md` |
| What was decided and why | `docs/decisions/README.md` (index, then one file) |
| How the code is organised | `docs/architecture/README.md` (index, then one topic file) |
| What runs in production | `docs/operations.md` |
| How the owner sets things up | `docs/setup-*.md` |
| German term ↔ identifier | `docs/glossary.md` |
| How a plan must look | `plans/README.md` |
| How instructions are written | `docs/meta/authoring.md` |
| Finished detail (never required reading) | `docs/archive.md` |
