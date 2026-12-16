# KI-Display

Inhalte aus Claude-Sitzungen (Claude Code im Web, Claude-Chat) auf Bildschirmen zu Hause anzeigen – z. B. „Zeig mir das Ergebnis in der Küche“.

**Bausteine**
- **Relay** auf einem VPS: MCP-Server für Claude, speichert Inhalte und verteilt sie per WebSocket an die Displays.
- **Displays**: je Bildschirm ein Raspberry Pi mit Chromium im Kiosk-Modus.

Erster Anwendungsfall: Co-Programmierung mit öffentlichen Repos. Persönliche Daten sind vorerst ausgeschlossen.

## Dokumentation
Die Projektdokumentation unter [`docs/`](docs/) ist auf Englisch und dient vor allem Claude zur Selbstorganisation:
[Konzept](docs/concept.md) · [Roadmap](docs/roadmap.md) · [Entscheidungen](docs/decisions/) · [VPS-Einrichtung](docs/setup-vps.md) · [Pi-Einrichtung](docs/setup-pi.md) · [Betrieb](docs/operations.md)

Status: Relay mit MCP-Server implementiert und getestet (Roadmap-Schritt 1); Einrichtung des VPS steht als Nächstes an.
