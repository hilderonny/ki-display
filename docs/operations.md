# Operations

## 1. Actual state
Updated after every user report.

### Relay (VPS)
| Item | State |
|---|---|
| OS | Ubuntu 26.04 |
| Setup | sections 1–3 done (Node.js 24, Caddy installed; exact versions in check-host output later); section 4 done (user kidisplay, deploy key read-only, clone of `main` in /opt/ki-display, build ok, 16 tests passed on VPS); sections 5–7 done (relay.env, service active, admin CLI, Caddy, verification) |
| SSH | non-default port (value kept off repo); key login for admin user works (2.2 done) |
| Versions | Ubuntu 26.04.1 LTS (kernel 7.0), Node v24.24.0, npm 11.21.3 (npm 12 notice ignored deliberately), Caddy v2.11.9 |
| Version / commit | relay 0.1.0; last verified commit 1cfced7 (merge PR #6, display client build e4327a5adcea); PR #7 deployed later for the step 5a test (exact commit not reported) |
| Deviations from guide | 2.2: root had no key → key copied from Windows PC; stale host key removed after fingerprint check. Guide updated. 2.4 skipped by user decision: password login stays enabled for other users, root login already disabled by provider/config. 2.4b done (key-only for admin user). 2.5 (ufw) skipped by user decision. Hoster firewall: only 443 and SSH port (port 80 closed by user decision → Caddyfile without redirect/HTTP challenge; port 80 is not checked, may be used by other apps later). 2.6 (unattended-upgrades) not enabled yet by user decision. |

Host check 2026-12-16 notes:
- Relay bound to 127.0.0.1:8787 only; Caddy admin API on loopback :2019; certificate Let's Encrypt (YE2), valid until 2027-03-16, auto-renewed by Caddy.
- ufw is **active** with pre-existing rules (SSH port, 443/tcp, other apps); 443/udp (HTTP/3) not allowed – fine, HTTP/2 is used.
- Other applications listen on further ports (not related to KI-Display).
- SSH: root had a password and root login was allowed → user set `PermitRootLogin no` (2026-12-16). Password login stays enabled for other users; admin user key-only via Match block (2.4b). Not verified by scripts (scope rule, decision 0016).
- unattended-upgrades unit is enabled (Ubuntu default) although the user did not enable it explicitly.

### Displays
| Name | Profile | Setup | Notes |
|---|---|---|---|
| test-pc | Windows PC browser, LAN | admin CLI, 2026-12-16 | test display |

Log:
- 2026-12-17: PR #5 deployed. Connector "KI-Display" added in claude.ai (custom connector, static `Authorization: Bearer` caller token `claude`); `list_displays` shows test-pc online, `show_html` greeting displayed and acked. Claude Code web: tools also available (confirmed later 2026-12-17, roadmap step 5). Observation: generation can take seconds to minutes with no feedback on the display → feature request (status indicator).

- 2026-12-16: display `test-pc` (Windows PC, browser, LAN) created via CLI; connect + reconnect after disabling the network adapter ok. Unplugging the cable did not show the badge (OS keeps TCP silently) → client now reacts to the browser `offline` event and abandons dead sockets immediately (deployed with PR #6).

### Verification runs
| Date | Commit | Target | Result |
|---|---|---|---|
| 2026-12-16 | step 1 | local relay (container) | 14/14 pass |
| 2026-12-16 | ef5a2f6 | production, no token (from cloud session) | 8 pass, 6 skip (need verifier token), 0 fail |
| 2026-12-16 | ef5a2f6 | production, verifier token (on VPS, option A) | 12 pass, 1 fail, 1 skip: show_html "content id mismatch" – race in check (restored content of a previous run matched first); fixed in checks.ts (PR #3) |
| 2026-12-16 | 83385de | production, verifier token (on VPS, option A) | **14/14 pass** |
| 2026-12-16 | 268d8e7 | production, verifier token (on VPS) | **15/15 pass** (incl. display client) |
| 2026-12-17 | 1cfced7 | production, verifier token (on VPS) | **16/16 pass** (incl. show_status) |

## 2. Managing displays
All via `sudo ki-display-admin` on the VPS (German help: `sudo ki-display-admin --help`):
- Add: `display add <name> --label <Text> --width <px> --height <px> --distance <m> --input none|touch|remote` → prints display token once
- Change profile: `display update <name> [...]`
- Rotate token: `display token <name>`; remove: `display remove <name>`
- Callers: `caller add|list|remove`; verifier: `verifier add|remove`

## 3. Updates
- Update relay: `sudo sh /opt/ki-display/relay/deploy/update.sh`
- Update display client
- OS updates (VPS, Pis)

## 4. Monitoring
- Logs: `journalctl -u ki-display-relay`, `journalctl -u caddy` (kiosk, CEC service: later)
- Display online status
- Certificate expiry

## 5. Backup
- `/var/lib/ki-display/relay.db` (displays, token hashes, history) – use `sqlite3 relay.db ".backup out.db"` while running
- `/etc/ki-display/relay.env`, `/etc/caddy/Caddyfile`

## 6. Troubleshooting
- Display shows nothing / does not connect
- Claude receives no ack
- Screen does not react to CEC
