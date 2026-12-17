# 0015 – Relay tech stack

- **Status:** accepted
- **Date:** 2026-12-16
- **Note:** the OAuth assumption below was settled by 0020 (static bearer token, no OAuth).

## Context
The relay needs an MCP server (remote, HTTP transport, likely OAuth for claude.ai connectors), WebSocket hub, persistent store and TLS termination.

## Decision
- Language/runtime: **TypeScript on Node.js (current LTS, 24.x)**
- MCP: **`@modelcontextprotocol/sdk`** (Streamable HTTP; its auth router if the connector requires OAuth)
- HTTP/WebSocket: **Fastify** + **`@fastify/websocket`**
- Store: **SQLite via `better-sqlite3`** (metadata, history, latest state, HTML)
- Reverse proxy/TLS: **Caddy** (automatic Let's Encrypt certificates, WebSocket passthrough)
- A **domain** (subdomain suffices) pointing to the VPS is required for the setup.

## Rationale
- The TypeScript SDK is the MCP reference implementation: new spec features (incl. auth) land there first and are best tested; it ships an OAuth authorization server router.
- Same language as the display client → shared protocol types.
- Fastify: fast, typed, mature WebSocket plugin. better-sqlite3: simple, synchronous, fast; prebuilt binaries for x64/arm64.
- Caddy: minimal configuration, automatic certificate renewal.
- Domain: standard Let's Encrypt validation, stable name for the connector URL and OAuth metadata; IP-address certificates are possible but short-lived and less widely supported.

## Alternatives
- Python (official `mcp` SDK, Starlette, aiosqlite): readable, but second language next to the JS client.
- Go (official go-sdk, coder/websocket, modernc sqlite): single binary, but SDK lags behind and the OAuth server would have to be written by hand.
- nginx + certbot / Traefik instead of Caddy: more manual configuration / mainly suited for Docker setups.
- Built-in `node:sqlite` instead of better-sqlite3: no native dependency, but less mature.
