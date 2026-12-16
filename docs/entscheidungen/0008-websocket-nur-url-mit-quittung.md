# 0008 – WebSocket überträgt nur URLs, Displays quittieren

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Das Relay muss Displays sofort benachrichtigen; Claude soll wissen, ob die Anzeige geklappt hat.

## Entscheidung
Das Relay sendet Displays per WebSocket nur die URL des Inhalts. Displays bestätigen `angezeigt` oder `Fehler`; das Relay gibt das als Tool-Ergebnis an den Aufrufer zurück.

## Begründung
Kleine Nachrichten, einheitlicher Weg für `show_html` und `show_url`, Inhalte bleiben normal per HTTPS ladbar (Cache, CSP-Header). Quittung macht Fehler für Claude sichtbar.

## Alternativen
- HTML im WebSocket übertragen: kein CSP-Header, große Nachrichten.
- Polling statt WebSocket: Verzögerung, mehr Last.
- Server-Sent Events: nur eine Richtung, Quittung bräuchte zweiten Kanal.
