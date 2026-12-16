# 0019 – Display pairing via Claude

- **Status:** accepted (implementation planned after roadmap step 5)
- **Date:** 2026-12-16

## Context
Displays are arbitrary browser devices that come and go (0018). Creating each display via `ki-display-admin` on the VPS needs SSH access and copying long tokens to tablets.

## Decision
- A device opening `/display/` without token connects to the relay as **unpaired** and shows a 6-digit pairing code (German UI).
- New MCP tools: `add_display(code, name, label, viewingDistanceM, input?)` creates the display, takes width/height/touch from the device info and pushes the new display token directly to the waiting device (stored per slot); `remove_display(name)` deletes display, token and history (connected device returns to pairing screen).
- Security: codes expire after 10 minutes, are single-use, limited number of pending devices and failed attempts per caller; only caller tokens (not verifier) may pair/remove. The token never appears in chat or UI.
- The admin CLI stays as fallback.

## Rationale
Fits "Claude controls the displays", no extra admin web UI, no token typing on tablets.

## Alternatives
- Admin web page with password login: independent of Claude, but more code and attack surface.
- CLI only: no extra work, but SSH needed for every new device.
