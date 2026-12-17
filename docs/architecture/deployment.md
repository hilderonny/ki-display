# Deployment

Actual state of the production VPS: `docs/operations.md`. Step-by-step guide: `docs/setup-vps.md`.

## Layout on the VPS (0017)
| Item | Value |
|---|---|
| Code | `/opt/ki-display` (git clone, owner `kidisplay`), built on the VPS |
| Config | `/etc/ki-display/relay.env` (from `relay/.env.example`) |
| Data | `/var/lib/ki-display/relay.db` |
| Service | `ki-display-relay` (systemd, hardened), bound to `127.0.0.1:8787` |
| TLS | Caddy on 443 with HSTS, TLS-ALPN challenge (port 80 closed) |
| Admin | `sudo ki-display-admin` (German output) |
| Update | `sudo sh /opt/ki-display/relay/deploy/update.sh` |

## Verification (0016)
- `npm run verify:deployment` with `VERIFY_BASE_URL` runs `relay/src/verify/checks.ts`; without `VERIFY_TOKEN` authenticated checks are skipped.
- From a cloud session only unauthenticated checks work: the egress proxy re-terminates TLS and would inject credentials into negative checks too. Authenticated checks run on the VPS with the verifier token (option A); the user sends the output.
- Certificate and loopback binding: `relay/deploy/check-host.sh`, run by the user, evaluated by Claude.
- Results go into `docs/operations.md`.

## Verification scope
Check only what the relay strictly needs and other applications cannot legitimately change. Never check general host settings (SSH, firewall, other ports, updates, port 80): the VPS is shared.
