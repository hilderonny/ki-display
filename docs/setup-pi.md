# Raspberry Pi setup (per screen)

> Step-by-step guide executed by the user. The user reports result or error (step number + output) after each section.
> Placeholders: `<DISPLAY_NAME>`, `<DISPLAY_TOKEN>`, `<RELAY_URL>`. Never put real values in the repo.
> When handing steps to the user, Claude presents them in German.

Status: outline – detailed steps follow after the display client (roadmap step 3).

## 1. Prerequisites
- Raspberry Pi 4 or 5, power supply, microSD, HDMI cable, screen with HDMI-CEC
- Raspberry Pi Imager

## 2. Operating system
- Flash Raspberry Pi OS Lite (64-bit)
- Set hostname, user, Wi-Fi/LAN, SSH key in Imager

## 3. Base configuration
- Updates, timezone, automatic security updates
- No inbound services except SSH within home network (firewall)

## 4. Register display in relay
- Create display token and profile (resolution, viewing distance, input) – needed for the kiosk URL in step 5

## 5. Kiosk
- Install cage and Chromium
- Autostart for kiosk user, disable screen blanking/power saving
- Client page and configuration (relay URL, display token)

## 6. HDMI-CEC service
- Install cec-utils, set up service, test on/off

## 7. Watchdog
- systemd watchdog for kiosk and CEC service

## 8. Verification
- Reboot → kiosk starts, connects, shows latest state
- CEC on/off, watchdog crash test
