# 0008 – WebSocket carries URLs only, displays ack

- **Status:** accepted
- **Date:** 2026-12-16

## Context
The relay must notify displays immediately; Claude should know whether display succeeded.

## Decision
The relay sends displays only the content URL via WebSocket. Displays reply `shown` or `error`; the relay returns this to the caller as tool result.

## Rationale
Small messages, one path for `show_html` and `show_url`, content loads via regular HTTPS (cache, CSP header). Ack makes failures visible to Claude.

## Alternatives
- HTML inside WebSocket message: no CSP header, large messages.
- Polling instead of WebSocket: latency, load.
- Server-Sent Events: one direction only, ack needs a second channel.
