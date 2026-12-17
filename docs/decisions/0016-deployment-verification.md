# 0016 – Remote deployment verification by Claude

- **Status:** accepted
- **Date:** 2026-12-16

## Context
The user sets up VPS and Pis manually following Claude's guides. Errors in the setup (TLS, proxy, headers, auth) are easy to miss by eye. Claude's cloud sessions have outbound network access (Default environment: unrestricted).

## Decision
- Every setup guide ends with a verification section; additionally Claude verifies the production endpoints itself from the cloud session with an automated test suite (`relay/test/deployment/`, run as `npm run verify:deployment`, base URL from env var `VERIFY_BASE_URL`, never committed).
- Checks without credentials (run first):
  - HTTPS reachable, HSTS (certificate details and redirect: host script, see constraints)
  - health endpoint
  - MCP endpoint rejects unauthenticated calls correctly (401 + `WWW-Authenticate` with resource metadata)
  - WebSocket endpoint rejects connections without/with wrong token
  - content endpoint: unknown ID → 404; security headers (CSP, `X-Content-Type-Options`, …)
  - open ports / loopback binding: host script
- Checks with credentials (end-to-end): a dedicated **verification display** (own token, not a real screen) connects as simulated display client; a caller-side round trip `show_html` → ack → content fetch with CSP is performed.
- Credentials never pass through chat or repo: they are provided to the cloud session as network secrets via the environment's credential mechanism, or the user runs the same suite on the VPS with its local `.env` and reports the output.
- Results are recorded in `docs/operations.md` (date, commit, passed/failed checks).

## Constraints found in step 1
- Outbound HTTPS from the cloud session goes through an egress proxy that **re-terminates TLS**: the real certificate and open ports cannot be checked from the session. These are covered by `relay/deploy/check-host.sh`, run by the user on the VPS; Claude evaluates its output.
- The proxy can inject a stored credential into requests to a host, but then also into the negative checks for that host. Authenticated checks from the session therefore need a separate host name (`VERIFY_AUTH_BASE_URL`, option B) – otherwise the user runs the suite on the VPS with the verifier token (option A). **User chose option A (2026-12-16).**
- Implemented: `relay/src/verify/checks.ts` (14 checks in step 1; 16 since the display client and `show_status`), CLI `npm run verify:deployment` (`VERIFY_BASE_URL`, optional `VERIFY_AUTH_BASE_URL`, `VERIFY_TOKEN`); the same checks run in the test suite against a local relay.

## Scope rule (user decision 2026-12-16)
Checks cover only configuration the relay strictly needs and that other applications or host settings do not affect. General host hardening (SSH, firewall, other open ports, automatic updates, port 80) is set up via the guide but **not verified** by scripts, since other applications on the VPS may legitimately change it.

## Rationale
Objective, repeatable acceptance of setup steps; same suite reused after every update; tests written in step 1 against the local relay are reused against production.

## Alternatives
- User checks manually with curl commands: error-prone, not repeatable.
- Monitoring service (uptime checker): only liveness, no correctness checks; may be added later.

## Open (settled)
How the caller credential is provided for automated checks: verifier token, run on the VPS (option A); connector auth is a static token (0020).
