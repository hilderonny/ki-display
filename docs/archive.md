# Archive

Finished milestone detail, newest first. Never required reading; search it when history matters. "Roadmap step N" in older decisions = milestone MN.

## Milestones done (acceptance criteria and evidence)
| # | Acceptance criterion | Done |
|---|---|---|
| M5a | `show_status` shows full-screen waiting screen with steps/elapsed time; next content replaces it; silence timeout, relay rejection and display load errors show an error screen; restored on reconnect | 2026-12-17, practical test ok after connector reconnect, PR #7 |
| M5 | Relay added as remote MCP connector in Claude (web and chat); `list_displays` returns displays with profiles | 2026-12-17, claude.ai chat + Claude Code web; static header token (0020) |
| M3 | Client page connects to relay, shows content in sandboxed iframe, acks `shown`/`error`, reconnects automatically (tested in desktop browser) | 2026-12-17, Chromium E2E tests; deployed with PR #6 (16/16 checks); user test on Windows PC browser |
| M2 | Relay runs on VPS as a service with valid certificate; survives reboot; `setup-vps.md` fully executed; deployment verification passes; actual state in `operations.md` | 2026-12-16, Ubuntu 26.04, 14/14 checks at 83385de |
| M1 | Runs locally; automated tests show `show_html`, `show_url`, `list_displays`, `power` against a simulated display incl. ack, token check, CSP header, latest state after reconnect; deployment suite passes locally | 2026-12-16, 16 tests, 14/14 checks; PR #1 |
| M0 | CLAUDE.md, concept, decisions, setup/operations outlines, roadmap, README in repo | 2026-12-16 |

## Restructuring 2026-12-17 (decision 0023)
`docs/concept.md` was split into `docs/spec.md` (goal, functions, stages; German) and `docs/architecture/`; `docs/roadmap.md` became `docs/status.md` (state) plus this archive (done criteria) and `docs/spec.md` (open criteria).
