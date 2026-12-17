# Status

_Read at the start of every session, updated at the end (`/close-session`). Current state only; finished detail moves to `docs/archive.md`._

## Milestones
| # | Milestone | Plan | State |
|---|---|---|---|
| M0 | Documentation scaffold | – | done |
| M1 | Relay + MCP server | – | done |
| M2 | VPS setup | – | done |
| M3 | Display client | – | done |
| M4 | Raspberry Pi kiosk with CEC | – | open |
| M5 | Connector in claude.ai and Claude Code web | – | done |
| M5a | Waiting/error screen | – | done |
| M5b | Display pairing via Claude | – | open |
| M6 | End-to-end test with the Pi | – | open |
| M7 | Voice assistant on the Pi | – | open |

States: open · planned (plan file exists) · in progress · done. Acceptance criteria of open milestones: `docs/spec.md`.

## Now
- Production relay runs PR #7 (last verified commit 1cfced7, 16/16 checks); details in `docs/operations.md`.
- Repo restructured after `hilderonny/kiprojektvorlage` (decision 0023); about to be published under 0BSD (0022).
- Display test device: `test-pc` (Windows browser).

## Next
Owner chooses the next milestone (M4 or M5b), then `/plan-milestone`.

## Open questions for the owner
- Pi screen power: how browser client and local CEC helper connect (M4).
- Content URLs: unguessable ID only, or signed short-lived URLs?
