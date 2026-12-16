# VPS setup

> Step-by-step guide executed by the user. The user reports result or error (step number + output) after each section.
> Placeholders: `<VPS_HOST>`, `<DOMAIN>`, `<ADMIN_USER>`. Never put real values in the repo.
> When handing steps to the user, Claude presents them in German.

Status: outline – detailed steps follow once the tech stack is chosen.

## 1. Prerequisites
- VPS with Linux (distribution/version: open)
- Domain/subdomain with DNS record pointing to the VPS
- SSH access

## 2. Basic hardening
- System update
- Admin user, SSH key, password login disabled
- Firewall (22, 80, 443 only)
- Automatic security updates

## 3. Install runtime
- (depends on chosen stack)

## 4. Install relay
- Fetch code from repo
- Create `.env` from `.env.example`, generate tokens
- Create data directory

## 5. Relay as service
- systemd unit, autostart, logs

## 6. Reverse proxy and TLS
- Proxy, certificate, WebSocket forwarding

## 7. Verification
- HTTPS request, health check, WebSocket test, reboot test

## 8. Updating
- Deploy new version, restart service
