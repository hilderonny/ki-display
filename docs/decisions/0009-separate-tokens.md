# 0009 – Separate tokens for caller and per display

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Two kinds of clients: callers (Claude connector) and displays.

## Decision
Separate tokens: one (or more) for callers, one per display.

## Rationale
A compromised display cannot push content to other displays and can be revoked individually. Clear role separation.

## Alternatives
- Single shared token: simple, no per-device revocation.
- Client certificates (mTLS) for displays: more secure, more setup and renewal effort.

## Open (settled)
Whether the Claude connector accepts a static bearer token or requires OAuth → settled by 0020: static bearer token.
