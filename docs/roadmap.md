# Roadmap

Reihenfolge ist verbindlich; ein Schritt gilt als erledigt, wenn sein Abnahmekriterium erfüllt und bestätigt ist.

| # | Schritt | Abnahmekriterium | Status |
|---|---|---|---|
| 0 | Dokumentationsgerüst | CLAUDE.md, Konzept, Entscheidungen, Gerüste für Setup/Betrieb, Roadmap, README im Repo | erledigt |
| 1 | Relay + MCP-Server | Lokal (im Repo/Container) startbar; automatisierte Tests zeigen: Tools `show_html`, `show_url`, `list_displays`, `power` funktionieren gegen einen simulierten Display-Client inkl. Quittung, Token-Prüfung (falsches Token → abgelehnt), Auslieferung mit CSP-Header, letzter Stand nach Reconnect | offen |
| 2 | VPS-Einrichtung | Relay läuft auf dem VPS als Dienst, per HTTPS mit gültigem Zertifikat erreichbar; Neustart des VPS → Relay läuft wieder; `docs/setup-vps.md` vollständig nachvollzogen, Ist-Stand in `docs/betrieb.md` | offen |
| 3 | Display-Client | Client-Seite verbindet sich mit dem Relay, zeigt Inhalte im Sandbox-iframe, quittiert `angezeigt`/`Fehler`, verbindet nach Verbindungsabbruch automatisch neu (im Browser am Rechner getestet) | offen |
| 4 | Pi-Einrichtung | Pi startet ohne Eingriff in den Kiosk mit Client-Seite; CEC schaltet Bildschirm an/aus; Watchdog startet abgestürzten Kiosk neu; keine offenen Ports; `docs/setup-pi.md` vollständig nachvollzogen | offen |
| 5 | Connector einbinden | Relay ist als Remote-MCP-Connector in Claude (Web und Chat) eingebunden; `list_displays` liefert die Displays mit Profilen | offen |
| 6 | End-to-End-Test | Aus einer Claude-Code-Web-Sitzung: „Zeig das Ergebnis in der Küche“ → Inhalt erscheint auf dem Pi-Bildschirm, Claude erhält „angezeigt“; Bildschirm per `power` aus/an; Inhalt nach Pi-Neustart wiederhergestellt | offen |
