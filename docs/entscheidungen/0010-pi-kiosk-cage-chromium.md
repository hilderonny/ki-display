# 0010 – Raspberry Pi mit Pi OS Lite, cage und Chromium-Kiosk

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Je Bildschirm wird ein günstiger, stabiler Anzeigerechner benötigt.

## Entscheidung
Raspberry Pi 4/5 mit Raspberry Pi OS Lite, cage (Wayland-Kiosk-Compositor) und Chromium im Kiosk-Modus.

## Begründung
Minimales System ohne Desktop, moderner Browser für beliebiges HTML, cage zeigt genau eine Anwendung im Vollbild.

## Alternativen
- Raspberry Pi OS Desktop + Autostart: mehr Ballast.
- Fertige Kiosk-/Signage-Distributionen (z. B. FullPageOS, Anthias): weniger Kontrolle über Client und Updates.
- Smart-TV-Browser / Fire-TV-Stick: kein CEC-Dienst, kein Watchdog, schwer zu steuern.
