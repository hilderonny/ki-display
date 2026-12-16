# Konzept KI-Display

## 1. Ziel
Claude-Sitzungen (Claude Code im Web, Claude-Chat) sollen Inhalte auf Bildschirmen im Haushalt anzeigen können: „Zeig mir das Ergebnis in der Küche.“

- **Erster Anwendungsfall:** Co-Programmierung mit öffentlichen Repos (Ergebnisse, Diagramme, Testausgaben, Vorschauen).
- **Vorerst ausgeschlossen:** persönliche Daten (Mail, Kalender, Kontakte).

## 2. Architektur

```
 Claude (Web/Chat)
      │  MCP über HTTPS (Aufrufer-Token)
      ▼
 ┌──────────── Relay (VPS, öffentlich, HTTPS) ────────────┐
 │  MCP-Server: show_html, show_url, list_displays, power │
 │  Inhaltsspeicher: ID → HTML (Verlauf, letzter Stand)   │
 │  Auslieferung /c/<id> mit Content-Security-Policy      │
 │  WebSocket-Hub für Displays (Display-Token je Gerät)   │
 └────────────────────────────────────────────────────────┘
      ▲  WebSocket (ausgehend vom Pi)   ▲  HTTPS-Abruf der Inhalte
      │                                 │
 ┌──────── Raspberry Pi je Bildschirm ─────────┐
 │  cage + Chromium (Kiosk)                    │
 │   └─ Client-Seite: WebSocket, Reconnect,    │
 │      Sandbox-iframe für Inhalte             │
 │  CEC-Dienst (Bildschirm an/aus)             │
 │  systemd-Watchdog                           │
 └─────────────────────────────────────────────┘
```

### 2.1 Inhalte
Claude erzeugt **vollständiges HTML** (Ressourcen inline oder per CDN), gestaltet nach dem **Display-Profil** des Zielbildschirms:
- Auflösung / Seitenverhältnis
- Betrachtungsabstand (bestimmt Schrift- und Elementgröße)
- Eingabemöglichkeit (keine / Touch / Fernbedienung über CEC)

### 2.2 Relay (VPS)
- **MCP-Server** (Remote, HTTP-Transport) mit Tools:
  - `show_html(display, html, title?)` – speichert HTML, zeigt es an
  - `show_url(display, url)` – zeigt eine externe URL an
  - `list_displays()` – Displays mit Profil und Online-Status
  - `power(display, on|off)` – Bildschirm per HDMI-CEC schalten
- **Speicher:** jeder Inhalt unter einer ID; Verlauf je Display, letzter Stand wird nach Neustart/Reconnect wieder angezeigt.
- **Auslieferung** gespeicherter Inhalte mit restriktiver Content-Security-Policy.
- **WebSocket-Hub:** schickt Displays nur die URL des Inhalts, nie das HTML selbst.

### 2.3 Display (Raspberry Pi 4/5)
- Raspberry Pi OS Lite, **cage** (Wayland-Kiosk-Compositor) + **Chromium** im Kiosk-Modus.
- **Client-Seite:** baut WebSocket zum Relay auf, verbindet automatisch neu, lädt Inhalte in ein **Sandbox-iframe** (`sandbox="allow-scripts"`, ohne `allow-same-origin`), meldet `angezeigt`/`Fehler`.
- **CEC-Dienst:** kleiner lokaler Dienst, schaltet den Bildschirm über HDMI-CEC.
- **systemd-Watchdog:** startet Kiosk/Dienste bei Hängern neu.
- **Nur ausgehende Verbindungen**, keine offenen Ports.

## 3. Datenfluss (Beispiel `show_html`)
1. Claude ruft `show_html(display="kueche", html=…)` mit Aufrufer-Token auf.
2. Relay prüft Token, speichert HTML unter neuer ID, vermerkt sie als letzten Stand von „kueche“.
3. Relay sendet per WebSocket `{type: "show", id, url}` an das Display.
4. Client lädt `url` ins Sandbox-iframe.
5. Client meldet `{type: "ack", id, status: "shown"|"error", detail?}`.
6. Relay gibt das Ergebnis als Tool-Antwort an Claude zurück (bei Zeitüberschreitung oder Display offline: entsprechende Meldung).

`power` läuft analog: Relay → WebSocket → Client → CEC-Dienst → Quittung.

## 4. Sicherheitsmodell
| Bedrohung | Maßnahme |
|---|---|
| Unbefugter Aufruf des MCP-Servers | Aufrufer-Token (Bearer), nur HTTPS |
| Fremdes Gerät gibt sich als Display aus | eigenes Token je Display, widerrufbar |
| Angezeigtes HTML greift Relay/Client an | Sandbox-iframe ohne `allow-same-origin` (opaker Ursprung, kein Zugriff auf Client-Seite, Cookies, Storage); CSP bei Auslieferung |
| Inhalt leitet Daten aus | CSP begrenzt Verbindungen; vorerst nur unkritische Inhalte (öffentliche Repos) |
| Angriff auf den Pi aus dem Netz | nur ausgehende Verbindungen, keine offenen Ports |
| Geheimnisse im Repo | nur Platzhalter und `.env.example` |
| Erraten von Inhalts-URLs | nicht erratbare IDs (offen: zusätzlich signierte, kurzlebige URLs) |

**Offene Punkte**
- Genaue CSP (Erlaubnis für CDNs vs. alles inline).
- Wird die Client-Seite lokal auf dem Pi oder vom Relay ausgeliefert?
- Schutz der Inhalts-URLs (nur ID vs. signiert).
- Wie authentifiziert sich der Claude-Connector (statisches Token vs. OAuth, je nach Anforderungen von claude.ai).

## 5. Ausbaustufen
1. **Basis (aktuell):** Anzeige von HTML/URLs, Bildschirm an/aus, öffentliche Inhalte.
2. **Rückkanal vom Display:** Eingaben (Touch, Fernbedienung) zurück an Claude bzw. an einen wartenden Aufrufer, z. B. „Weiter“, Auswahl, Bestätigung.
3. **Persönliche Daten nach dem Muster „Cloud plant, lokal wird ausgeführt“:** Claude erzeugt nur Vorlage/Plan (z. B. „zeige die nächsten 3 Termine so an“); ein lokaler Dienst im Heimnetz holt die Daten und füllt die Vorlage. Persönliche Daten verlassen das Heimnetz nicht und laufen nicht über das Relay.
