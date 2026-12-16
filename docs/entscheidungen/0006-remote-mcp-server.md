# 0006 – Remote-MCP-Server mit vier Tools

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Claude Code im Web und Claude-Chat binden externe Fähigkeiten über Remote-MCP-Connectors ein.

## Entscheidung
Das Relay ist ein Remote-MCP-Server (HTTP-Transport) mit den Tools `show_html`, `show_url`, `list_displays` (inkl. Profilen) und `power` (Bildschirm an/aus).

## Begründung
Ein Connector funktioniert in beiden Claude-Oberflächen; kleiner, klarer Werkzeugsatz.

## Alternativen
- Eigene REST-API mit Aufruf per curl aus Claude Code: im Chat nicht nutzbar.
- Lokaler MCP-Server (stdio): in Web-Sitzungen nicht verfügbar.
