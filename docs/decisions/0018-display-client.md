# 0018 – Display client: served by the relay, plain JavaScript, any browser device

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Open question from the concept: is the client page served locally on the Pi or by the relay? The user wants displays to be any browser device (Pi kiosk, iPad/Android tablets, several browser windows on one PC's monitors), added and removed dynamically.

## Decision
- The relay serves the client at `https://<DOMAIN>/display/` (files from `display-client/`, fixed allowlist, `Cache-Control: no-cache`).
- A **service worker** (network first, 4 s timeout, cache fallback) makes the page start even when the relay is unreachable; the page then shows "Keine Verbindung" and keeps reconnecting.
- **Plain JavaScript ES modules, no build step.** Types via JSDoc (`// @ts-check`), checked by `npm run typecheck` in `relay/` against the shared `relay/src/protocol.ts`.
- **Token:** opened once as `/display/#token=<token>` (fragment never reaches the server/logs), stored in `localStorage`, removed from the address bar. Several displays in one browser: `/display/?slot=<name>#token=…` (one storage key per slot). `#reset` clears the token. Without token a German setup screen with input field is shown.
- **Device info:** the client reports viewport (CSS px), devicePixelRatio and touch in `hello` and on resize (`device` message); `list_displays` returns it as `device` while online. The configured profile (incl. viewing distance) stays authoritative.
- **Updates:** relay computes a build id (hash of client files); `welcome` carries it; clients reload once when it differs.
- **Liveness:** relay sends JSON `ping` every `PING_INTERVAL_MS`; clients reconnect after 2.5 intervals of silence; exponential backoff up to 30 s. Close code 4000 (replaced by another window with the same token) stops reconnecting to avoid ping-pong.
- **Content display:** new sandboxed iframe per item (`allow-scripts`), swapped in after `load` (no flicker); 10 s load timeout → error ack. Own content (`/c/<id>`) is checked with `HEAD` first → missing content is reported as error. External pages (`show_url`) cannot be verified (blocked framing still fires `load`).
- **CSP:** client page `script-src 'self'`, `frame-src 'self' https: http:`, `frame-ancestors 'none'`; content `/c/<id>` additionally gets `frame-ancestors <relay origin>` (only the own client may frame it).
- **Screen power:** browsers cannot switch screens; the web client answers `power` with an error ("nicht verfügbar"). The Pi gets a local helper in roadmap step 4 (design open).
- UI: idle screen with clock, display label and connection state; status badge over content when disconnected; fullscreen button and Screen Wake Lock for tablets; web app manifest for "add to home screen".

## Rationale
Central updates for all device types, no software on tablets/PCs, strict same-origin CSP possible, no build tooling for the client.

## Alternatives
- Local file on the Pi: offline from the start, but per-device updates and no clean `frame-ancestors`; unusable for tablets.
- Local start page + redirect: two pages to maintain without benefit over the service worker.
- TypeScript with build step: compile step and bundler for a few hundred lines; JSDoc gives the same checks.
