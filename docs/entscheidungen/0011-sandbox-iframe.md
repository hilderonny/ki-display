# 0011 – Inhalte im Sandbox-iframe ohne allow-same-origin

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Angezeigtes HTML ist nicht vertrauenswürdig, die Client-Seite hält das Display-Token und die WebSocket-Verbindung.

## Entscheidung
Die Client-Seite lädt Inhalte in ein iframe mit `sandbox="allow-scripts"` ohne `allow-same-origin`.

## Begründung
Inhalte laufen mit opakem Ursprung: kein Zugriff auf die Client-Seite, ihr Token, Cookies oder Storage; Skripte (Diagramme, Animationen) funktionieren trotzdem.

## Alternativen
- Inhalt direkt als Seite laden: Inhalt könnte Client ersetzen/Token lesen.
- iframe mit `allow-same-origin`: hebt den Schutz praktisch auf.
- Ohne `allow-scripts`: zu stark eingeschränkt für interaktive/dynamische Inhalte.
