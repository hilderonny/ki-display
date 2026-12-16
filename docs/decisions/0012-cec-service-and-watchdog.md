# 0012 – HDMI-CEC service and systemd watchdog

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Screens should be switched on/off remotely; the kiosk must run unattended.

## Decision
A small local service on the Pi switches the screen via HDMI-CEC. systemd monitors kiosk and services via watchdog and restarts them when hung.

## Rationale
CEC works with most TVs without extra hardware; systemd is already present.

## Alternatives
- Only cut HDMI signal (DPMS): TV often stays on or shows "no signal".
- Smart plug: extra hardware, hard power cut.
- External watchdog/monitoring: more effort, no benefit.
