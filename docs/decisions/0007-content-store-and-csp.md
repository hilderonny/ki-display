# 0007 – Store content under ID, serve with CSP

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Displays must restore content after reboot; HTML comes from a language model and is untrusted.

## Decision
The relay stores every content item under an unguessable ID, keeps history and latest state per display, and serves content with a restrictive Content-Security-Policy.

## Rationale
Recovery and traceability; CSP limits what content may load and where it may send data.

## Alternatives
- In-memory only: no history, lost on restart.
- Push HTML directly via WebSocket: see 0008.
