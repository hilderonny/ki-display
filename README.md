# KI-Display

Inhalte aus Claude-Sitzungen (Claude Code im Web, Claude-Chat) auf Bildschirmen zu Hause anzeigen – z. B. „Zeig mir das Ergebnis in der Küche“.

**Bausteine**
- **Relay** auf einem VPS: MCP-Server für Claude, speichert Inhalte und verteilt sie per WebSocket an die Displays.
- **Displays**: je Bildschirm ein Raspberry Pi mit Chromium im Kiosk-Modus.

Erster Anwendungsfall: Co-Programmierung mit öffentlichen Repos. Persönliche Daten sind vorerst ausgeschlossen.

## Dokumentation
- [Konzept](docs/konzept.md)
- [Roadmap](docs/roadmap.md)
- [Entscheidungen](docs/entscheidungen/)
- [VPS einrichten](docs/setup-vps.md) · [Pi einrichten](docs/setup-pi.md) · [Betrieb](docs/betrieb.md)

Status: Konzeptphase, noch kein Code.
