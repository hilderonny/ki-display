# 0020 – Connector authentication: static bearer token header

- **Status:** accepted
- **Date:** 2026-12-16
- Settles the open point of 0009/0017 (static token vs. OAuth).

## Context
claude.ai custom connectors support OAuth (CIMD, DCR, own client), no auth, and **static request headers** ("API key"), available on all plans (Free … Enterprise). Values are sent verbatim (scheme included), max. four headers, `authorization` is an always-allowed header name. Auth settings cannot be edited later (remove and re-add). Source: claude.com/docs/connectors/building/authentication, /custom/add-unlisted.

## Decision
- The connector uses a **caller token** (`ki-display-admin caller add claude`) sent as header `Authorization: Bearer kdc_…`.
- Connector URL: `https://<DOMAIN>/mcp`.
- No OAuth server in the relay for now.

## Rationale
Single user; works with the existing relay without new code or a login page; token revocable via CLI.

## Alternatives
- OAuth 2.1 (CIMD/DCR, PKCE, RFC 9728/8414 metadata, login page): per-user, expiring tokens, but much more code and attack surface; reported integration issues. Revisit if several users or Team/Enterprise sharing become relevant (there the header token is shared by all members).
