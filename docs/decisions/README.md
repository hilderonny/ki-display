# Decisions

One file per decision: `NNNN-short-title.md` (four digits, no gaps, never renumbered). This index lists every file with its status; `tests/meta.test.mjs` checks both. "Roadmap step N" in older decisions = milestone MN (`docs/status.md`).

## Format
```markdown
# NNNN – <title>

- **Status:** accepted | assumption | superseded by NNNN
- **Date:** YYYY-MM-DD

## Context
## Decision
## Rationale
## Alternatives
```

- `accepted` = decided by the owner, binding.
- `assumption` = made by Claude while implementing; the owner may overturn it (then a new file replaces it).
- A changed decision gets a new file; the old one is kept with `Status: superseded by NNNN`. Never rewrite an accepted decision; add a `Note:` line pointing to the newer one.

## Index

| No. | Title | Status |
|---|---|---|
| [0001](0001-way-of-working.md) | Way of working: Claude Code on the web, manual setup with feedback loop | accepted |
| [0002](0002-no-secrets-in-repo.md) | No secrets in the repo | accepted |
| [0003](0003-initial-scope.md) | Initial scope: public repos, no personal data | accepted |
| [0004](0004-claude-generates-html-per-profile.md) | Claude generates complete HTML per display profile | accepted |
| [0005](0005-relay-on-vps.md) | Central relay on own VPS | accepted |
| [0006](0006-remote-mcp-server.md) | Remote MCP server with four tools | accepted |
| [0007](0007-content-store-and-csp.md) | Store content under ID, serve with CSP | accepted |
| [0008](0008-websocket-url-only-with-ack.md) | WebSocket carries URLs only, displays ack | accepted |
| [0009](0009-separate-tokens.md) | Separate tokens for caller and per display | accepted |
| [0010](0010-pi-kiosk-cage-chromium.md) | Raspberry Pi with Pi OS Lite, cage and Chromium kiosk | accepted |
| [0011](0011-sandbox-iframe.md) | Content in sandboxed iframe without allow-same-origin | accepted |
| [0012](0012-cec-service-and-watchdog.md) | HDMI-CEC service and systemd watchdog | accepted |
| [0013](0013-outbound-only.md) | Displays use outbound connections only | accepted |
| [0014](0014-documentation-language.md) | Documentation language | accepted |
| [0015](0015-relay-tech-stack.md) | Relay tech stack: TypeScript/Node, MCP SDK, Fastify, better-sqlite3, Caddy | accepted |
| [0016](0016-deployment-verification.md) | Remote deployment verification by Claude | accepted |
| [0017](0017-relay-design-step1.md) | Relay design details (step 1) | accepted |
| [0018](0018-display-client.md) | Display client: served by relay, plain JS, any browser device | accepted |
| [0019](0019-display-pairing-via-claude.md) | Display pairing via Claude (pairing code, `add_display`/`remove_display`) | accepted, planned |
| [0020](0020-connector-auth-static-header.md) | Connector auth: static bearer token header (no OAuth) | accepted |
| [0021](0021-waiting-and-error-screen.md) | Waiting and error screen (`show_status`, silence timeout) | accepted |
| [0022](0022-public-repo-0bsd.md) | Public repository under 0BSD | accepted |
| [0023](0023-structure-from-project-template.md) | Project structure from `kiprojektvorlage` | accepted |
