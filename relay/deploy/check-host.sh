#!/bin/sh
# Prints the VPS state for verification. Output contains no secrets; send it to Claude.
# Usage: sudo sh /opt/ki-display/relay/deploy/check-host.sh <DOMAIN>
DOMAIN="${1:?Domain fehlt}"
section() { printf '\n=== %s ===\n' "$1"; }
section "OS";            . /etc/os-release && echo "$PRETTY_NAME"; uname -r
section "Versions";      echo "node $(node -v 2>&1)"; caddy version 2>&1 | head -1
section "Commit";        runuser -u kidisplay -- git -C /opt/ki-display log -1 --format='%h %s (%ci)' 2>&1
section "Relay service"; systemctl is-enabled ki-display-relay; systemctl is-active ki-display-relay
section "Caddy service"; systemctl is-enabled caddy; systemctl is-active caddy
# Loopback/wildcard addresses are kept, specific public addresses are masked.
section "Listening TCP ports"; ss -tlnH | awk '{print $4}' | sed -E '/^(127\.|0\.0\.0\.0:|\*:|\[::\]:|\[::1\]:)/!{s/^[0-9.]+:/<public-IPv4>:/; s/^\[[0-9a-f:]+\]:/<public-IPv6>:/}' | sort -u
section "Relay port bound to loopback only"; ss -tlnH 'sport = :8787' | awk '{print $4}'
section "Firewall";      ufw status 2>&1 | head -12
section "SSH (global)"; sshd -T 2>/dev/null | grep -E '^(port|passwordauthentication|permitrootlogin)'
section "SSH (admin user ${SUDO_USER:-?})"; sshd -T -C "user=${SUDO_USER:-root},host=check,addr=192.0.2.1" 2>/dev/null | grep -E '^(passwordauthentication|permitrootlogin)'
section "Root password status"; passwd -S root 2>&1 | awk '{print $1, $2}'
section "Unattended upgrades"; systemctl is-enabled unattended-upgrades 2>&1
section "Local health";  curl -fsS http://127.0.0.1:8787/health; echo
section "Certificate";   echo | openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null | openssl x509 -noout -issuer -subject -enddate
section "Config (non-secret keys)"; grep -E '^(HOST|PORT|PUBLIC_BASE_URL|DB_PATH)=' /etc/ki-display/relay.env | sed "s#$DOMAIN#<DOMAIN>#"
