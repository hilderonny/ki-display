# 0013 – Displays use outbound connections only

- **Status:** accepted
- **Date:** 2026-12-16

## Context
The Pis sit in the home network.

## Decision
Displays only open outbound connections (WebSocket and HTTPS to relay). No port forwarding, no inbound services from the internet.

## Rationale
Smaller attack surface; works behind NAT without router configuration.

## Alternatives
- Relay pushes via HTTP to displays: needs port forwarding or VPN.
- VPN (WireGuard) between VPS and home network: possible, but extra component.
