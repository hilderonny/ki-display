# Raspberry Pi einrichten (je Bildschirm)

> Schritt-für-Schritt-Anleitung. Bitte nach jedem Abschnitt Ergebnis oder Fehlermeldung (Schrittnummer + Ausgabe) zurückmelden.
> Platzhalter: `<DISPLAY_NAME>`, `<DISPLAY_TOKEN>`, `<RELAY_URL>`. Echte Werte nie ins Repo.

Status: Gerüst – Detailschritte folgen nach dem Display-Client (Roadmap Schritt 3).

## 1. Voraussetzungen
- Raspberry Pi 4 oder 5, Netzteil, microSD, HDMI-Kabel, Bildschirm mit HDMI-CEC
- Raspberry Pi Imager

## 2. Betriebssystem
- Raspberry Pi OS Lite (64 bit) flashen
- Hostname, Benutzer, WLAN/LAN, SSH-Schlüssel im Imager setzen

## 3. Grundkonfiguration
- Updates, Zeitzone, automatische Sicherheitsupdates
- Keine eingehenden Dienste außer SSH im Heimnetz (Firewall)

## 4. Kiosk
- cage und Chromium installieren
- Autostart des Kiosk-Benutzers, Bildschirmschoner/Energiesparen aus
- Client-Seite und Konfiguration (Relay-URL, Display-Token)

## 5. HDMI-CEC-Dienst
- cec-utils installieren, Dienst einrichten, Test an/aus

## 6. Watchdog
- systemd-Watchdog für Kiosk und CEC-Dienst

## 7. Display im Relay registrieren
- Display-Token und Profil (Auflösung, Betrachtungsabstand, Eingabe) anlegen

## 8. Prüfung
- Neustart → Kiosk startet, verbindet sich, zeigt letzten Stand
- CEC an/aus, Absturztest Watchdog
