# Security

## Tokens (0009, 0017, 0020)
- Kinds: `caller` (`kdc_…`, MCP for all real displays), `display` (`kdd_…`, one display, WebSocket only), `verifier` (`kdv_…`, MCP + WebSocket for the hidden probe display `_verify`).
- 256-bit random, stored only as SHA-256 hash, shown once by the admin CLI, revocable.
- The claude.ai connector sends the caller token as static header `Authorization: Bearer kdc_…`; no OAuth.
- Display token: opened once as `/display/#token=…` (fragment never reaches server logs), kept in `localStorage` per `slot`.

## Content isolation (0007, 0011, 0018)
- Content runs in an iframe with `sandbox="allow-scripts"` (no `allow-same-origin`) → opaque origin, no access to the client page or its token.
- `/c/<id>` CSP: scripts/styles inline + any https CDN, `connect-src https:`, no forms, CSP `sandbox allow-scripts`, `frame-ancestors <relay origin>`. Override: `CONTENT_CSP`.
- Client page CSP: `script-src 'self'`, `frame-src 'self' https: http:`, `frame-ancestors 'none'`.

## Threat model
| Threat | Mitigation |
|---|---|
| Unauthorized MCP calls | caller token, HTTPS only |
| Rogue device poses as display | separate revocable token per display |
| Displayed HTML attacks client | sandboxed iframe, CSP |
| Content exfiltrates data | CSP allows only HTTPS; only non-sensitive content for now (0003) |
| Attack on displays from network | outbound connections only |
| Secrets in repo | placeholders and `.env.example` only (0002) |
| Guessing content URLs | 128-bit random IDs |

## Open questions
- Screen power on the Pi: how the browser client and a local CEC helper connect (M4).
- Protection of content URLs: ID only vs. signed short-lived URLs.
