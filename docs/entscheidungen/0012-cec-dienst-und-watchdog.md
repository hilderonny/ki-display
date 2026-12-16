# 0012 – HDMI-CEC-Dienst und systemd-Watchdog

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Bildschirme sollen ferngesteuert an/aus gehen; der Kiosk muss ohne Eingriff laufen.

## Entscheidung
Ein kleiner lokaler Dienst auf dem Pi schaltet den Bildschirm per HDMI-CEC. systemd überwacht Kiosk und Dienste per Watchdog und startet sie bei Hängern neu.

## Begründung
CEC funktioniert mit den meisten Fernsehern ohne Zusatzhardware; systemd ist bereits vorhanden.

## Alternativen
- Nur HDMI-Signal abschalten (DPMS): Fernseher bleibt oft an bzw. zeigt „Kein Signal“.
- Schaltbare Steckdose: Zusatzhardware, harte Abschaltung.
- Externer Watchdog/Monitoring: mehr Aufwand ohne Mehrwert.
