# 0011 – Content in sandboxed iframe without allow-same-origin

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Displayed HTML is untrusted; the client page holds the display token and WebSocket connection.

## Decision
The client page loads content into an iframe with `sandbox="allow-scripts"`, without `allow-same-origin`.

## Rationale
Content runs with an opaque origin: no access to the client page, its token, cookies or storage; scripts (charts, animations) still work.

## Alternatives
- Load content as top-level page: content could replace the client / read the token.
- iframe with `allow-same-origin`: practically removes the protection.
- Without `allow-scripts`: too restrictive for dynamic content.
