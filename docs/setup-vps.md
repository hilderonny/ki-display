# VPS einrichten

> Schritt-für-Schritt-Anleitung. Bitte nach jedem Abschnitt Ergebnis oder Fehlermeldung (Schrittnummer + Ausgabe) zurückmelden.
> Platzhalter: `<VPS_HOST>`, `<DOMAIN>`, `<ADMIN_USER>`. Echte Werte nie ins Repo.

Status: Gerüst – Detailschritte folgen nach Wahl des Technologie-Stacks.

## 1. Voraussetzungen
- VPS mit Linux (Distribution/Version: offen)
- Domain bzw. Subdomain mit DNS-Eintrag auf den VPS
- SSH-Zugang

## 2. Grundabsicherung
- Systemupdate
- Admin-Benutzer, SSH-Schlüssel, Passwort-Login aus
- Firewall (nur 22, 80, 443)
- Automatische Sicherheitsupdates

## 3. Laufzeitumgebung installieren
- (abhängig vom gewählten Stack)

## 4. Relay installieren
- Code aus dem Repo holen
- `.env` aus `.env.example` anlegen, Tokens erzeugen
- Datenverzeichnis anlegen

## 5. Relay als Dienst
- systemd-Unit, Autostart, Logs

## 6. Reverse Proxy und TLS
- Proxy einrichten, Zertifikat, WebSocket-Weiterleitung

## 7. Prüfung
- HTTPS-Aufruf, Health-Check, WebSocket-Test, Neustart-Test

## 8. Aktualisieren
- Neue Version einspielen, Dienst neu starten
