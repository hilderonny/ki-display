# 0013 – Displays nur mit ausgehenden Verbindungen

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Die Pis stehen im Heimnetz.

## Entscheidung
Displays bauen nur ausgehende Verbindungen auf (WebSocket und HTTPS zum Relay). Keine Portfreigaben, keine eingehenden Dienste aus dem Internet.

## Begründung
Kleinere Angriffsfläche, funktioniert hinter NAT ohne Router-Konfiguration.

## Alternativen
- Relay pusht per HTTP an Displays: erfordert Portfreigabe oder VPN.
- VPN (WireGuard) zwischen VPS und Heimnetz: möglich, aber zusätzliche Komponente.
