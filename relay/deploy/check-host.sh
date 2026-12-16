#!/bin/sh
# Prints the relay-related VPS state for verification. Output contains no secrets; send it to Claude.
# Scope: only what the relay strictly needs. General host settings (SSH, firewall, other ports,
# updates) are deliberately not checked: other applications may legitimately change them.
# Usage: sudo sh /opt/ki-display/relay/deploy/check-host.sh <DOMAIN>
DOMAIN="${1:?Domain fehlt}"
section() { printf '\n=== %s ===\n' "$1"; }
section "Versions";      echo "node $(node -v 2>&1)"; caddy version 2>&1 | head -1
section "Commit";        runuser -u kidisplay -- git -C /opt/ki-display log -1 --format='%h %s (%ci)' 2>&1
section "Relay service"; systemctl is-enabled ki-display-relay; systemctl is-active ki-display-relay
section "Caddy service"; systemctl is-enabled caddy; systemctl is-active caddy
section "Relay port (expected: 127.0.0.1:8787 only)"; ss -tlnH 'sport = :8787' | awk '{print $4}'
section "Local health";  curl -fsS http://127.0.0.1:8787/health; echo
section "Certificate";   echo | openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null | openssl x509 -noout -issuer -subject -enddate
section "Config (non-secret keys)"; grep -E '^(HOST|PORT|PUBLIC_BASE_URL|DB_PATH)=' /etc/ki-display/relay.env | sed "s#$DOMAIN#<DOMAIN>#"
section "Data directory"; stat -c '%U:%G %a %n' /var/lib/ki-display /etc/ki-display /etc/ki-display/relay.env
