# VPS setup

> Step-by-step guide executed by the user. The user reports result or error (step number + output) after each section.
> Placeholders: `<VPS_HOST>`, `<DOMAIN>`, `<ADMIN_USER>`. Never put real values in the repo.
> When handing steps to the user, Claude presents them in German.

Status: outline – detailed steps follow after roadmap step 1. Stack: see decision 0015.

## 1. Prerequisites
- VPS with Linux (distribution/version: open)
- Domain/subdomain (required) with A/AAAA record pointing to the VPS
- SSH access

## 2. Basic hardening
- System update
- Admin user, SSH key, password login disabled
- Firewall (22, 80, 443 only)
- Automatic security updates

## 3. Install runtime
- Node.js LTS (24.x)
- Caddy

## 4. Install relay
- Fetch code from repo
- Create `.env` from `.env.example`, generate tokens
- Create data directory

## 5. Relay as service
- systemd unit, autostart, logs

## 6. Reverse proxy and TLS
- Caddyfile: `<DOMAIN>` → relay port; certificate is obtained automatically; WebSocket passthrough is default

## 7. Verification
- User: quick checks (HTTPS request, health check, reboot test)
- Claude: deployment test suite against `https://<DOMAIN>` (decision 0016); user provides credentials via environment secrets or runs the suite on the VPS

## 8. Updating
- Deploy new version, restart service
