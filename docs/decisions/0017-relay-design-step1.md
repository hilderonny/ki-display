# 0017 – Relay design details (step 1)

- **Status:** accepted (items marked *(provisional)* confirmed by the user on 2026-12-16)
- **Date:** 2026-12-16

## Context
Implementation of roadmap step 1 required concrete choices for auth, protocol, storage and deployment.

## Decision
- **Token model:** three token kinds, random 256-bit, stored only as SHA-256 hash in SQLite:
  - `caller` (`kdc_…`): MCP access to all real displays.
  - `display` (`kdd_…`): bound to one display, WebSocket only.
  - `verifier` (`kdv_…`): MCP + WebSocket, restricted to the hidden probe display `_verify` (deployment checks).
  Tokens are created/rotated with the admin CLI (`ki-display-admin`, German output) and shown once.
- **Displays and profiles** live in the database, managed via the admin CLI.
- **MCP:** stateless Streamable HTTP at `POST /mcp`, JSON responses, one server instance per request; bearer token auth; `GET/DELETE /mcp` → 405.
- **OAuth deferred to roadmap step 5** *(provisional)*: step 1 uses static caller tokens (enough for tests and Claude Code CLI). The claude.ai connector auth requirements are checked in step 5; OAuth endpoints are added then if needed. → Settled by 0020: static header token, no OAuth.
- **WebSocket `/ws`:** auth either via `Authorization: Bearer` on the upgrade request (non-browser clients) or a first `hello` message within 5 s (browsers cannot set headers; keeps tokens out of URLs/logs). Close codes 4401 unauthorized, 4400 bad message, 4000 replaced by newer connection. Ping every 30 s, dead connections terminated. Ack message: `{type:"ack", requestId, ok, detail?}`.
- **Content:** IDs are random 128-bit base64url; `GET /c/<id>` serves HTML immutable with a default CSP *(provisional)*: scripts/styles inline + any https CDN, `connect-src https:`, no forms, plus CSP `sandbox allow-scripts` (opaque origin even when opened top-level). `frame-ancestors` is left open until the client page origin is decided (step 3). Overridable via `CONTENT_CSP`.
- `show_url` content is stored for history but sent to the display as the external URL itself.
- History limited to 100 items per display; the latest item is re-sent when a display connects.
- **Deployment** *(provisional)*: git clone on the VPS with a read-only deploy key (repo was private at the time; plain HTTPS clone once public, see 0022), build on the VPS (`npm ci && npm run build`), systemd unit with hardening, Caddy on 443 with HSTS (port 80 closed by user decision: no redirect, TLS-ALPN challenge only), relay bound to 127.0.0.1:8787. Updates via `deploy/update.sh`.

## Rationale
Minimal moving parts, no secrets in config files, every role revocable, tests can exercise the full flow without real hardware.

## Alternatives
- Tokens in `.env`/JSON file: secrets in plain text, editing errors; rejected.
- Token in WebSocket URL query: ends up in proxy/access logs; rejected.
- Stateful MCP sessions: not needed for four simple tools.
- Deployment via release artifacts (GitHub Actions build, download on VPS) or container images: more infrastructure; possible later.
- Strict CSP (inline only, no CDNs): safer against exfiltration but contradicts 0004 (CDN resources allowed).
