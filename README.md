# KI-Display

**Zeig's mir in der Küche.** KI-Display bringt Inhalte aus Claude-Sitzungen (claude.ai-Chat, Claude Code im Web) auf beliebige Bildschirme zu Hause – Fernseher, Tablets, Browserfenster auf dem PC-Monitor.

Claude gestaltet die Anzeige passend zum Bildschirm (Auflösung, Betrachtungsabstand, Eingabemöglichkeit), schickt sie über einen eigenen Relay-Server an das Display und erhält eine Bestätigung zurück, ob sie wirklich angezeigt wurde.

[![Lizenz: 0BSD](https://img.shields.io/badge/Lizenz-0BSD-blue.svg)](LICENSE)

## Funktionen
- **Eigener MCP-Connector für Claude** mit den Werkzeugen
  - `list_displays` – verfügbare Displays mit Profil und Online-Status
  - `show_html` – vollständiges HTML-Dokument anzeigen (Diagramme, Testergebnisse, Übersichten …)
  - `show_url` – eine bestehende Webseite anzeigen
  - `show_status` – Warte- und Fehlerbildschirm mit Schritten und Laufzeit, während Claude arbeitet
  - `power` – Bildschirm per HDMI-CEC ein-/ausschalten (Raspberry Pi, in Arbeit)
- **Beliebige Geräte als Display:** Der Display-Client ist eine Webseite – einfach im Browser öffnen, auf Tablets als App zum Home-Bildschirm hinzufügen. Mehrere Displays in einem Browser möglich.
- **Robust:** automatischer Reconnect, letzter Inhalt wird nach Neustart wiederhergestellt, Service Worker für den Start ohne Verbindung, Erkennung, wenn Claude sich nicht mehr meldet.
- **Sicher:** getrennte, widerrufbare Tokens für Claude und jedes Display; Inhalte laufen in einer Sandbox mit Content-Security-Policy; Displays bauen nur ausgehende Verbindungen auf.

## So funktioniert es

```
 Claude (Chat / Claude Code)
      │  MCP über HTTPS (Caller-Token)
      ▼
 Relay auf eigenem VPS ── speichert Inhalte, liefert sie mit CSP aus
      │  WebSocket: nur die URL des Inhalts, Display bestätigt
      ▼
 Display (Browser / Raspberry Pi im Kiosk-Modus)
      └─ lädt den Inhalt in einen abgeschotteten iframe
```

1. Claude fragt mit `list_displays`, welche Bildschirme es gibt und wie sie beschaffen sind.
2. Claude erzeugt passendes HTML und ruft `show_html` auf.
3. Das Relay speichert den Inhalt unter einer unratbaren ID und schickt dem Display die URL.
4. Das Display zeigt den Inhalt und meldet `shown` oder `error` – Claude erfährt das Ergebnis direkt.

## Komponenten
| Verzeichnis | Inhalt |
|---|---|
| [`relay/`](relay/) | Relay-Server: TypeScript/Node.js, MCP-SDK, Fastify, SQLite; Admin-CLI `ki-display-admin`; Deployment-Dateien (systemd, Caddy) |
| [`display-client/`](display-client/) | Display-Client: reines JavaScript ohne Build-Schritt, wird vom Relay unter `/display/` ausgeliefert |
| [`docs/`](docs/) | Konzept, Roadmap, Architekturentscheidungen, Einrichtungsanleitungen (Englisch) |

## Stand
| Schritt | Status |
|---|---|
| Relay mit MCP-Server | ✅ fertig |
| Einrichtung auf dem VPS (HTTPS, systemd, automatische Prüfungen) | ✅ fertig |
| Display-Client im Browser | ✅ fertig |
| Connector in claude.ai und Claude Code im Web | ✅ fertig |
| Warte- und Fehlerbildschirm | ✅ fertig |
| Raspberry Pi als Kiosk-Display mit HDMI-CEC | ⏳ offen |
| Displays direkt über Claude koppeln (Pairing-Code) | ⏳ offen |
| Sprachassistent auf dem Pi (eigenes Aktivierungswort, wählbares LLM) | 💡 geplant |

Details: [Roadmap](docs/roadmap.md).

## Loslegen

### Entwicklung
Voraussetzung: Node.js 24.

```bash
cd relay && npm ci
npm test            # Integrationstests mit simulierten Displays (Browser-Tests via Playwright, falls vorhanden)
npm run typecheck   # Relay und Display-Client
npm run build && npm start
```

Konfiguration über Umgebungsvariablen, Vorlage: [`relay/.env.example`](relay/.env.example).

### Eigene Installation
Die Anleitungen sind Schritt für Schritt mit erwarteten Ergebnissen und Prüfungen aufgebaut (auf Englisch):
1. [VPS einrichten](docs/setup-vps.md) – Domain, Node.js, Caddy (TLS), systemd-Dienst
2. [Connector in claude.ai hinzufügen](docs/setup-connector.md)
3. [Display hinzufügen](docs/setup-display.md) – beliebiges Gerät mit Browser
4. [Raspberry Pi einrichten](docs/setup-pi.md) – Gliederung, Details folgen

Nach der Einrichtung prüft eine automatische Testsuite die produktiven Endpunkte: `VERIFY_BASE_URL=https://<DOMAIN> npm run verify:deployment`.

## Sicherheit und Grenzen
- Inhalte liegen auf dem Relay; gedacht sind sie vorerst für **nicht vertrauliche Inhalte** (z. B. Arbeit an öffentlichen Repos). Persönliche Daten wie Mails oder Kalender sind bewusst ausgeschlossen.
- Angezeigtes HTML gilt als nicht vertrauenswürdig: Sandbox-iframe ohne `allow-same-origin`, eigene Content-Security-Policy, kein Zugriff auf das Display-Token.
- Tokens werden nur als Hash gespeichert und einmalig angezeigt. Im Repo stehen keine Geheimnisse, nur Platzhalter.

Mehr dazu im [Konzept](docs/concept.md) und in den [Entscheidungen](docs/decisions/).

## Wie das Projekt entsteht
KI-Display wird vollständig mit Claude Code im Web entwickelt. Die Dokumentation unter `docs/` ist deshalb auf Englisch und dient vor allem Claude zur Selbstorganisation über Sitzungen hinweg; jede Architekturentscheidung ist als eigene Datei festgehalten.

## Lizenz
[0BSD](LICENSE) – frei nutzbar, ohne Bedingungen.
