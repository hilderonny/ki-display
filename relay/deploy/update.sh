#!/bin/sh
# Update relay to the latest commit of the checked-out branch. Run with sudo.
set -eu
as_kd() { runuser -u kidisplay -- env HOME=/var/lib/ki-display "$@"; }
cd /opt/ki-display
as_kd git pull --ff-only
cd relay
as_kd npm ci
as_kd npm run build
systemctl restart ki-display-relay
sleep 2
systemctl --no-pager --lines=0 status ki-display-relay
curl -fsS http://127.0.0.1:8787/health && echo
echo "Commit: $(as_kd git -C /opt/ki-display rev-parse --short HEAD)"
