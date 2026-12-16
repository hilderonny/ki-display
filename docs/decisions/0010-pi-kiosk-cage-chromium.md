# 0010 – Raspberry Pi with Pi OS Lite, cage and Chromium kiosk

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Each screen needs a cheap, stable display computer.

## Decision
Raspberry Pi 4/5 with Raspberry Pi OS Lite, cage (Wayland kiosk compositor) and Chromium in kiosk mode.

## Rationale
Minimal system without desktop, modern browser for arbitrary HTML, cage shows exactly one app fullscreen.

## Alternatives
- Raspberry Pi OS Desktop + autostart: more bloat.
- Ready-made kiosk/signage distributions (e.g. FullPageOS, Anthias): less control over client and updates.
- Smart TV browser / streaming stick: no CEC service, no watchdog, hard to control.
