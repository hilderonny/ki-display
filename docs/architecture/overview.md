# Overview

## Components
```
 Claude (claude.ai chat / Claude Code on the web)
      │  MCP over HTTPS (caller token)
      ▼
 ┌──────────── Relay (VPS, public, HTTPS) ─────────────────┐
 │  MCP server: show_html, show_url, show_status,          │
 │              list_displays, power                       │
 │  Content store: ID → HTML (history, latest state)       │
 │  Serving /c/<id> with Content-Security-Policy           │
 │  Serving the display client at /display/                │
 │  WebSocket hub for displays (token per device)          │
 └─────────────────────────────────────────────────────────┘
      ▲  WebSocket (outbound)           ▲  HTTPS fetch of content
      │                                 │
 Display: any browser (PC window, tablet) or Raspberry Pi kiosk
   client page: WebSocket, reconnect, sandboxed iframe for content
   Pi only (planned): cage + Chromium, CEC helper, systemd watchdog
```

- **Relay** (decisions 0005, 0015, 0017): TypeScript on Node.js 24, `@modelcontextprotocol/sdk` (stateless Streamable HTTP), Fastify + `@fastify/websocket`, `better-sqlite3`, Caddy for TLS.
- **Display client** (0018): plain JS ES modules with JSDoc types, no build; served by the relay; service worker for offline start. Displays only connect outbound (0013).
- **Content** (0004): Claude writes complete HTML per display profile (resolution, viewing distance, input) from `list_displays`.

## Data flow (`show_html`)
1. Claude calls `show_html(display, html)` with the caller token.
2. Relay stores the HTML under a new ID as latest state of the display.
3. Relay sends `{type:"show", requestId, contentId, url, title?}` via WebSocket.
4. Client loads `url` into a new sandboxed iframe, then acks `{type:"ack", requestId, ok, detail?}`.
5. Relay returns `shown` / `error` / `timeout` / `offline` as tool result.

`power` follows the same path to the client (browser clients answer "nicht verfügbar").

## Folder layout
```
relay/src/        index.ts (entry), server.ts (routes), mcp.ts (tools), hub.ts (WebSocket), service.ts (logic),
                  store.ts (SQLite), tokens.ts, config.ts, version.ts, client.ts (serves display client),
                  protocol.ts (shared protocol types), cli.ts (admin CLI), verify/ (deployment checks)
relay/test/       vitest integration tests with simulated displays; browser.test.ts (Playwright, skipped if unavailable)
relay/scripts/    screenshots.ts → docs/images/
relay/deploy/     systemd unit, Caddyfile.example, ki-display-admin wrapper, update.sh, check-host.sh
display-client/   index.html, app.js, connection.js, view.js, sw.js, style.css, manifest
pi/               (planned, M4) Pi system files: CEC helper, systemd units, kiosk config
tests/            meta.test.mjs: documentation rules and consistency
```

## Tests
- `npm run check` (root): meta tests, relay typecheck (incl. client JSDoc via `tsconfig.client.json`), relay tests.
- Relay tests start a real relay on a random port with an in-memory DB (`relay/test/helpers.ts`); the deployment checks of `relay/src/verify/checks.ts` run against it too.
