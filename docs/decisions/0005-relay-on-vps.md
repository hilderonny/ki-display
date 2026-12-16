# 0005 – Central relay on own VPS

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Claude runs in the cloud; screens are in the home network behind NAT.

## Decision
A relay on the user's own VPS (public, HTTPS) mediates between Claude and displays.

## Rationale
Claude reaches only public endpoints; displays connect outbound. Full control over data and software.

## Alternatives
- Home server with port forwarding/DynDNS: opens the home network.
- Tunnel service (e.g. Cloudflare Tunnel, Tailscale Funnel) to a home server: third-party dependency.
- Managed pub/sub service: third party, less control.
