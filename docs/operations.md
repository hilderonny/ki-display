# Operations

## 1. Actual state
Updated after every user report.

### Relay (VPS)
| Item | State |
|---|---|
| OS | Ubuntu 26.04 |
| npm | 11.21.3 (bundled with Node 24; npm 12 notice ignored deliberately) |
| Setup | sections 1–3 done (Node.js 24, Caddy installed; exact versions in check-host output later); section 4 done (user kidisplay, deploy key read-only, clone of `main` in /opt/ki-display, build ok, 16 tests passed on VPS); section 5 done (relay.env, service active, admin CLI); PR #2 pulled; old ad-hoc clone can be removed |
| SSH | non-default port (value kept off repo); key login for admin user works (2.2 done) |
| Version / commit | – |
| Deviations from guide | 2.2: root had no key → key copied from Windows PC; stale host key removed after fingerprint check. Guide updated. 2.4 skipped by user decision: password login stays enabled for other users, root login already disabled by provider/config. 2.4b done (key-only for admin user). 2.5 (ufw) skipped by user decision. Hoster firewall: only 443 and SSH port (port 80 closed by user decision → Caddyfile without redirect/HTTP challenge; port 80 is not checked, may be used by other apps later). 2.6 (unattended-upgrades) not enabled yet by user decision. |

### Displays
| Name | Profile | Setup | Notes |
|---|---|---|---|
| – | – | – | – |

### Verification runs
| Date | Commit | Target | Result |
|---|---|---|---|
| 2026-12-16 | step 1 | local relay (container) | 14/14 pass |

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
