# Roadmap

Order is binding; a step is done when its acceptance criterion is met and confirmed by the user.

| # | Step | Acceptance criterion | Status |
|---|---|---|---|
| 0 | Documentation scaffold | CLAUDE.md, concept, decisions, setup/operations outlines, roadmap, README in repo | done |
| 1 | Relay + MCP server | Runs locally (in repo/container); automated tests show: tools `show_html`, `show_url`, `list_displays`, `power` work against a simulated display client incl. ack, token check (wrong token → rejected), serving with CSP header, latest state after reconnect; deployment test suite (decision 0016) passes against the local relay | done 2026-12-16 (16 tests, 14/14 checks pass; merged via PR #1) |
| 2 | VPS setup | Relay runs on VPS as a service, reachable via HTTPS with valid certificate; VPS reboot → relay runs again; `setup-vps.md` fully executed; Claude's deployment verification against production passes; actual state in `operations.md` | done 2026-12-16 (Ubuntu 26.04; deployment checks 14/14 pass at 83385de) |
| 3 | Display client | Client page connects to relay, shows content in sandboxed iframe, acks `shown`/`error`, reconnects automatically after connection loss (tested in desktop browser) | implemented 2026-12-16 (Chromium E2E tests pass) – awaiting deployment + user test in a browser |
| 4 | Pi setup | Pi boots unattended into kiosk with client page; CEC switches screen on/off; watchdog restarts crashed kiosk; no open ports; `setup-pi.md` fully executed; Claude's verification shows the display online and acking | open |
| 5 | Connect connector | Relay is added as remote MCP connector in Claude (web and chat); `list_displays` returns displays with profiles | done 2026-12-17 (claude.ai chat + Claude Code web; static header token, decision 0020) |
| 5a | Waiting/error screen (decision 0021) | `show_status` shows full-screen waiting screen with steps/elapsed time; next content replaces it; silence timeout, relay rejection and display load errors show an error screen; restored on reconnect | deployed 2026-12-17 (1cfced7, 16/16 checks) – awaiting practical test |
| 5b | Display pairing via Claude (decision 0019) | New device without token shows pairing code; Claude pairs it with `add_display` (token delivered to device, profile from device info) and removes it with `remove_display`; expired/wrong codes rejected; tests + deployment checks updated | open |
| 6 | End-to-end test | From a Claude Code web session: "show the result in the kitchen" → content appears on the Pi screen, Claude receives `shown`; screen off/on via `power`; content restored after Pi reboot | open |
