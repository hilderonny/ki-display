# Protocol

Source of truth: `relay/src/mcp.ts` (tools), `relay/src/server.ts` (routes), `relay/src/protocol.ts` (WebSocket messages). This file explains; it does not repeat field lists.

## MCP tools
| Tool | Purpose |
|---|---|
| `list_displays` | displays with profile, online state, device info, current content/status |
| `show_html` | store HTML and show it; waits for the ack |
| `show_url` | show an external page (stored for history, sent as the URL itself) |
| `show_status` | full-screen waiting (`working`) or error screen (decision 0021) |
| `power` | screen on/off; only a Pi kiosk can do it (M4) |

Server instructions in `mcp.ts` tell Claude the workflow (list → status → content) and content rules (German, self-contained, sandbox limits).

## HTTP endpoints
| Endpoint | Purpose | Auth |
|---|---|---|
| `GET /health` | liveness + version | none |
| `POST /mcp` | MCP (stateless Streamable HTTP, JSON responses); `GET`/`DELETE` → 405 | caller or verifier token |
| `GET /ws` | display WebSocket | display/verifier token via header or first `hello` |
| `GET /c/<id>` | stored HTML with content CSP | none (unguessable ID) |
| `GET /display/` | display client (fixed file allowlist, `no-cache`) | none; token via `#token=` fragment |

## WebSocket
- Auth: `Authorization: Bearer` on upgrade, or `hello` within 5 s (browsers). Close codes: 4401 unauthorized, 4400 bad message, 4000 replaced by a newer connection (client stops reconnecting).
- `welcome` carries the client build id; clients reload once when it differs.
- Relay sends JSON `ping` every `PING_INTERVAL_MS`; clients reconnect after 2.5 silent intervals, backoff up to 30 s.
- Client reports viewport, devicePixelRatio and touch in `hello` and `device`; the configured profile stays authoritative.
- On connect the relay re-sends the active status, otherwise the latest content.

## Waiting and error screen (0021)
- `show_status` covers the display; the next `show_html`/`show_url` replaces it.
- Silence timeout: 2 × `expectedSeconds` (default 60 s), clamped to `STATUS_TIMEOUT_MIN_MS`/`MAX_MS` (3–15 min) → "Keine Rückmeldung von Claude".
- Active status lives in relay memory only (lost on restart).

## Display client behaviour
New sandboxed iframe per item, swapped in after `load`; 10 s load timeout → error ack. Own content is checked with `HEAD` first; external pages cannot be verified. History: 100 items per display.
