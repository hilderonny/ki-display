# 0016 – Remote deployment verification by Claude

- **Status:** accepted
- **Date:** 2026-12-16

## Context
The user sets up VPS and Pis manually following Claude's guides. Errors in the setup (TLS, proxy, headers, auth) are easy to miss by eye. Claude's cloud sessions have outbound network access (Default environment: unrestricted).

## Decision
- Every setup guide ends with a verification section; additionally Claude verifies the production endpoints itself from the cloud session with an automated test suite (`relay/test/deployment/`, run as `npm run verify:deployment`, base URL from env var `VERIFY_BASE_URL`, never committed).
- Checks without credentials (run first):
  - DNS resolves, TLS certificate valid (issuer, expiry, hostname), HTTP → HTTPS redirect, HSTS
  - health endpoint
  - MCP endpoint rejects unauthenticated calls correctly (401 + `WWW-Authenticate` with resource metadata)
  - OAuth metadata endpoints (protected resource, authorization server) reachable and consistent
  - WebSocket endpoint rejects connections without/with wrong token
  - content endpoint: unknown ID → 404; security headers (CSP, `X-Content-Type-Options`, …)
  - no unexpected open ports/paths (e.g. relay port not reachable directly, only 80/443)
- Checks with credentials (end-to-end): a dedicated **verification display** (own token, not a real screen) connects as simulated display client; a caller-side round trip `show_html` → ack → content fetch with CSP is performed.
- Credentials never pass through chat or repo: they are provided to the cloud session as network secrets via the environment's credential mechanism, or the user runs the same suite on the VPS with its local `.env` and reports the output.
- Results are recorded in `docs/operations.md` (date, commit, passed/failed checks).

## Rationale
Objective, repeatable acceptance of setup steps; same suite reused after every update; tests written in step 1 against the local relay are reused against production.

## Alternatives
- User checks manually with curl commands: error-prone, not repeatable.
- Monitoring service (uptime checker): only liveness, no correctness checks; may be added later.

## Open
How exactly the caller credential is provided for automated checks depends on the connector auth (static token vs. OAuth, see 0009); settled in roadmap step 1/5.
