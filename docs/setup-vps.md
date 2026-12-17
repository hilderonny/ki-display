# VPS setup

> Step-by-step guide executed by the user. Claude hands steps over in German.
> The user reports after each section: step number + output (or "ok").
> Placeholders: `<DOMAIN>` (e.g. `display.example.org`), `<ADMIN_USER>`, `<SSH_PORT>` (provider may use a non-22 port), `<BRANCH>`. Never put real values in the repo.

Status: executed on the user's VPS (roadmap step 2 done 2026-12-16); actual state and deviations in `operations.md`.

Target OS: Ubuntu 26.04 (user's VPS; Debian 12/13 and Ubuntu 24.04 should work as well). Note: Ubuntu 26.04 ships sudo-rs and Rust coreutils; commands here avoid sudo flags they may not support. Commands run as `<ADMIN_USER>` with sudo unless noted.

## 1. Prerequisites
1.1 VPS with one of the target OS versions, SSH access as root or a sudo user.
1.1b Ports reachable from the internet: 443/tcp (443/udp optional for HTTP/3) and `<SSH_PORT>`. Port 80 is not required (closed on the user's VPS; Caddy uses the TLS-ALPN challenge on 443, no HTTP redirect).

1.2 DNS: A (and AAAA if the VPS has IPv6) record `<DOMAIN>` → VPS address.
- Check (on VPS): `getent ahosts <DOMAIN>` → shows the VPS address(es).

## 2. Basic hardening
2.1 Update system:
```sh
sudo apt update && sudo apt full-upgrade -y
```
2.2 Admin user with SSH key (skip if a sudo user with key login exists). As root on the VPS:
```sh
adduser <ADMIN_USER> && usermod -aG sudo <ADMIN_USER>
```
On the user's own PC (root on the VPS often has no key, so copying root's `authorized_keys` does not help):
- Create key if missing: `ssh-keygen -t ed25519`
- Copy key (password asked one last time): Linux/macOS `ssh-copy-id -p <SSH_PORT> <ADMIN_USER>@<DOMAIN>`; Windows PowerShell:
  `type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh -p <SSH_PORT> <ADMIN_USER>@<DOMAIN> "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"`
- "REMOTE HOST IDENTIFICATION HAS CHANGED": compare with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the VPS; only if equal remove the stale entry with `ssh-keygen -R <DOMAIN>` (happened in first run: VPS reinstalled / domain reused).
- Check: new terminal: `ssh -p <SSH_PORT> <ADMIN_USER>@<DOMAIN>` works without password, `sudo true` works.

2.3 Determine the SSH port (needed for the firewall):
```sh
sudo sshd -T | grep -E '^port'
sudo ss -tlnp | grep -E 'sshd|systemd'
```
- Expected: the port the user connects with (`<SSH_PORT>`). Ubuntu ≥ 24.04 uses socket activation, so the listener may show as `systemd`.

2.4 *(optional, skipped on the user's VPS: other users need password login; root login was already disabled)* Disable password and root login. **Keep the current SSH session open until the check succeeds.**
```sh
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n' | sudo tee /etc/ssh/sshd_config.d/10-hardening.conf
sudo sshd -t && sudo systemctl restart ssh
sudo sshd -T | grep -E '^(passwordauthentication|permitrootlogin|kbdinteractiveauthentication)'
```
- Expected: all three lines end with `no`.
- Check: new terminal login as `<ADMIN_USER>` still works.

2.4b Alternative to 2.4 (chosen on the user's VPS): key-only login just for the admin user:
```sh
printf 'Match User <ADMIN_USER>\n    PasswordAuthentication no\n    KbdInteractiveAuthentication no\n' | sudo tee /etc/ssh/sshd_config.d/10-admin-keyonly.conf
sudo sshd -t && sudo systemctl restart ssh
```

2.5 Firewall *(optional if the hoster's firewall already allows only 443 and `<SSH_PORT>`; the relay binds to 127.0.0.1 anyway – `check-host.sh` shows the listening ports)* (**use `<SSH_PORT>`, otherwise SSH is locked out**):
```sh
sudo apt install -y ufw
sudo ufw allow <SSH_PORT>/tcp && sudo ufw allow 443/tcp && sudo ufw allow 443/udp
sudo ufw enable
```
- Check: `sudo ufw status` → `<SSH_PORT>`/tcp, 443/tcp, 443/udp ALLOW; new terminal login still works.

2.6 *(optional, not yet enabled on the user's VPS)* Automatic security updates:
```sh
sudo apt install -y unattended-upgrades && sudo dpkg-reconfigure -f noninteractive unattended-upgrades
```
- Check: `systemctl is-enabled unattended-upgrades` → `enabled`.

## 3. Runtime and tools
3.1 Node.js 24 LTS (NodeSource) and build tools (for `better-sqlite3` if no prebuilt binary matches):
```sh
sudo apt install -y curl ca-certificates gnupg git build-essential python3
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo bash -
sudo apt install -y nodejs
```
- Check: `node -v` → `v24.x`, `npm -v` → `11.x` or newer.

3.2 Caddy (official repository):
```sh
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```
- Check: `caddy version` → `v2.x`; `systemctl is-active caddy` → `active`.

## 4. System user, directories, code
4.1 User and directories:
```sh
sudo useradd --system --home-dir /var/lib/ki-display --create-home --shell /usr/sbin/nologin kidisplay
sudo chmod 750 /var/lib/ki-display
sudo install -d -o kidisplay -g kidisplay -m 755 /opt/ki-display
sudo install -d -o root -g kidisplay -m 750 /etc/ki-display
```
- Check: `id kidisplay`; `ls -ld /opt/ki-display /var/lib/ki-display /etc/ki-display`.

4.2 *(only while the repo is private; for a public repo skip this and clone via HTTPS in 4.3)* Deploy key (read-only access for the VPS):
```sh
sudo -u kidisplay ssh-keygen -t ed25519 -N "" -C ki-display-vps -f /var/lib/ki-display/.ssh/id_ed25519
sudo cat /var/lib/ki-display/.ssh/id_ed25519.pub
```
- Then on GitHub: repo `ki-display` → Settings → Deploy keys → Add deploy key, paste the public key, **do not** allow write access.

4.3 Clone (GitHub host key is accepted on first use):
```sh
sudo -u kidisplay env GIT_SSH_COMMAND="ssh -o StrictHostKeyChecking=accept-new" \
  git clone --branch <BRANCH> git@github.com:hilderonny/ki-display.git /opt/ki-display
```
- `<BRANCH>`: `main`.
- Public repo without deploy key: `sudo -u kidisplay git clone --branch <BRANCH> https://github.com/hilderonny/ki-display.git /opt/ki-display`.
- Existing clones via deploy key keep working after the repo becomes public; `update.sh` pulls from whatever remote is configured.
- Check: `sudo -u kidisplay git -C /opt/ki-display log -1 --oneline` shows the expected commit.

4.4 Build and test:
```sh
cd /opt/ki-display/relay
sudo -u kidisplay npm ci
sudo -u kidisplay npm run build
sudo -u kidisplay npm test
```
- Expected: build without errors; all tests passed (browser E2E tests are skipped if no Chromium is installed).

## 5. Configuration and service
5.1 Configuration:
```sh
sudo install -m 640 -o root -g kidisplay /opt/ki-display/relay/.env.example /etc/ki-display/relay.env
sudo nano /etc/ki-display/relay.env
```
Set: `PUBLIC_BASE_URL=https://<DOMAIN>`, `DB_PATH=/var/lib/ki-display/relay.db`; keep `HOST=127.0.0.1`, `PORT=8787`.

5.2 systemd service:
```sh
sudo cp /opt/ki-display/relay/deploy/ki-display-relay.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now ki-display-relay
```
- Check: `systemctl is-active ki-display-relay` → `active`; `curl -s http://127.0.0.1:8787/health` → `{"status":"ok","version":"0.1.0"}`.
- On error: `journalctl -u ki-display-relay -n 50 --no-pager`.

5.3 Admin command:
```sh
sudo install -m 755 /opt/ki-display/relay/deploy/ki-display-admin /usr/local/bin/
sudo ki-display-admin display list
```
- Expected: `Keine Displays.`

## 6. Reverse proxy and TLS (Caddy)
6.1 Caddyfile:
```sh
sed 's/<DOMAIN>/<DOMAIN>/' /opt/ki-display/relay/deploy/Caddyfile.example | sudo tee /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
```
(Replace the second `<DOMAIN>` in the `sed` command with the real domain.)
- Check (on the VPS; curl on Windows defaults to HTTP/1.1, which is fine too): `curl -sI https://<DOMAIN>/health` → `HTTP/2 200` with `strict-transport-security`.
- On error: `journalctl -u caddy -n 50 --no-pager` (certificate issuance needs port 443 reachable from the internet and DNS correct).

## 7. Verification
7.1 Reboot test: `sudo reboot`; after login: `systemctl is-active ki-display-relay caddy` → `active` twice.

7.2 Host state (user runs, sends full output to Claude):
```sh
sudo sh /opt/ki-display/relay/deploy/check-host.sh <DOMAIN>
```
Claude checks only relay-relevant items: versions, commit, services enabled+active, port 8787 bound to 127.0.0.1 only, local health, certificate issuer/expiry, config, file permissions. General host settings (SSH, firewall, other ports, updates) are deliberately not checked (decision 0016).

7.3 Remote checks by Claude (no credentials): user tells Claude `<DOMAIN>`; Claude runs `VERIFY_BASE_URL=https://<DOMAIN> npm run verify:deployment`. Authenticated checks are skipped.

7.4 End-to-end checks (verifier token, probe display `_verify`):
```sh
sudo ki-display-admin verifier add
```
Chosen: option A (decision 0016).
- **A (on VPS):** `cd /opt/ki-display/relay && sudo -u kidisplay env VERIFY_BASE_URL=https://<DOMAIN> VERIFY_TOKEN=<VERIFIER_TOKEN> npm run -s verify:deployment` → user sends output.
- Expected: `N passed, 0 skipped, 0 failed (of N).` (actual numbers: `operations.md`)

7.5 Optionally remove the verifier afterwards: `sudo ki-display-admin verifier remove` (re-create for the next verification).

## 8. Updating
```sh
sudo sh /opt/ki-display/relay/deploy/update.sh
```
- Expected: service `active`, health JSON with the new version, commit hash.
- Then repeat 7.2–7.4 as requested by Claude.
