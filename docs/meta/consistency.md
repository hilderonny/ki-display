# Consistency: facts repeated across files

Each fact has one source of truth. Repeated copies are listed here and checked by `tests/meta.test.mjs` where feasible. Before committing, `grep -rn <changed name> README.md CLAUDE.md docs/` and update every hit.

| Fact | Source of truth | Repeated in | Checked |
|---|---|---|---|
| MCP tool names | `relay/src/mcp.ts` | `README.md` (Funktionen), `CLAUDE.md`, `docs/architecture/protocol.md`, `docs/setup-connector.md` | yes |
| Milestone state | `docs/status.md` | `README.md` "Stand" table (same IDs, ✅ ⇔ `done`) | yes |
| Decisions and status | `docs/decisions/NNNN-*.md` | `docs/decisions/README.md` index | yes |
| Relay source files | `relay/src/` | `docs/architecture/overview.md` folder layout | yes |
| Endpoints, messages | `relay/src/server.ts`, `relay/src/protocol.ts` | `docs/architecture/protocol.md` | no |
| Deployed state | `docs/operations.md` | `docs/status.md` "Now" (one line) | no |
| Display client UI | `display-client/` | `docs/images/` (`npm --prefix relay run screenshots`) | no |
| Links | – | all markdown | relative links resolve |

Rules:
- No volatile numbers (test or check counts, versions, commits) outside `docs/operations.md` and `docs/archive.md`.
- Decisions are records: never rewrite an accepted one; add a `Note:` line pointing to the newer decision.
- A new kind of repeated fact gets a row here and, if feasible, a test.
