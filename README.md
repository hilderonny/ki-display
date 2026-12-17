# KI-Display

**Zeig's mir in der Küche.** KI-Display bringt Inhalte aus Claude-Sitzungen (claude.ai-Chat, Claude Code im Web) auf Bildschirme zu Hause.

**Jeder Browser wird zum Display:** ein Fenster auf dem zweiten Monitor, ein Tablet an der Wand, ein alter Laptop – einfach eine URL öffnen, keine Installation. Für Fernseher gibt es zusätzlich den Raspberry Pi als Kiosk-Display mit Ein-/Ausschalten per HDMI-CEC (in Arbeit).

Claude gestaltet die Anzeige passend zum Bildschirm (Auflösung, Betrachtungsabstand, Eingabemöglichkeit), schickt sie über einen eigenen Relay-Server an das Display und erhält eine Bestätigung zurück, ob sie wirklich angezeigt wurde.

[![Lizenz: 0BSD](https://img.shields.io/badge/Lizenz-0BSD-blue.svg)](LICENSE)

## Beispiele
Einfach im Chat oder in Claude Code sagen, was wohin soll – Claude wählt Layout und Schriftgröße passend zum Bildschirm.

> **„Lass die Tests laufen und zeig mir das Ergebnis in der Küche.“**

Während Claude arbeitet, zeigt das Display einen Wartebildschirm mit Fortschritt – danach das Ergebnis, groß genug für drei Meter Abstand:

| Wartebildschirm (`show_status`) | Ergebnis (`show_html`) |
|---|---|
| ![Wartebildschirm mit Fortschritt](docs/images/waiting.png) | ![Testübersicht auf dem Fernseher](docs/images/tests-kitchen.png) |

> **„Zeichne mir die Architektur als Diagramm auf den Monitor im Arbeitszimmer.“**

Das „Display“ ist hier ein ganz normales Browserfenster auf dem zweiten Monitor:

![Architekturdiagramm im Browserfenster](docs/images/diagram-browser.png)

> **„Fass die offenen Punkte auf dem Tablet im Wohnzimmer zusammen.“**

![Offene Punkte auf dem Tablet](docs/images/issues-tablet.png)

Ohne Inhalt zeigt jedes Display Uhrzeit, Namen und Verbindungsstatus:

![Ruhebildschirm](docs/images/idle.png)

Weitere Ideen: Code-Review-Zusammenfassung neben dem Schreibtisch, Build-Status im Flur, eine Webseite mit `show_url` auf den Fernseher holen, den Bildschirm abends per `power` ausschalten.

<sub>Die Screenshots erzeugt `npm run screenshots` im Ordner `relay/` mit dem echten Relay und Display-Client.</sub>

## Funktionen
- **Eigener MCP-Connector für Claude** mit den Werkzeugen
  - `list_displays` – verfügbare Displays mit Profil und Online-Status
  - `show_html` – vollständiges HTML-Dokument anzeigen (Diagramme, Testergebnisse, Übersichten …)
  - `show_url` – eine bestehende Webseite anzeigen
  - `show_status` – Warte- und Fehlerbildschirm mit Schritten und Laufzeit, während Claude arbeitet
  - `power` – Bildschirm per HDMI-CEC ein-/ausschalten (Raspberry Pi, in Arbeit)
- **Beliebige Geräte als Display:** Der Display-Client ist eine Webseite – im Browserfenster auf dem PC, auf Tablets als App zum Home-Bildschirm hinzugefügt, oder auf einem Raspberry Pi im Kiosk-Modus. Mehrere Displays in einem Browser möglich (z. B. ein Fenster pro Monitor).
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
 Display (Browserfenster, Tablet oder Raspberry Pi im Kiosk-Modus)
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
| # | Schritt | Status |
|---|---|---|
| 1 | Relay mit MCP-Server | ✅ fertig |
| 2 | Einrichtung auf dem VPS (HTTPS, systemd, automatische Prüfungen) | ✅ fertig |
| 3 | Display-Client im Browser | ✅ fertig |
| 4 | Raspberry Pi als Kiosk-Display mit HDMI-CEC | ⏳ offen |
| 5 | Connector in claude.ai und Claude Code im Web | ✅ fertig |
| 5a | Warte- und Fehlerbildschirm | ✅ fertig |
| 5b | Displays direkt über Claude koppeln (Pairing-Code) | ⏳ offen |
| 6 | Ende-zu-Ende-Test mit dem Raspberry Pi | ⏳ offen |
| 7 | Sprachassistent auf dem Pi (eigenes Aktivierungswort, wählbares LLM) | 💡 geplant |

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
