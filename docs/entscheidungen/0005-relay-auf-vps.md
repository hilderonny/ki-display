# 0005 – Zentrales Relay auf eigenem VPS

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Claude läuft in der Cloud; die Bildschirme stehen im Heimnetz hinter NAT.

## Entscheidung
Ein Relay auf dem eigenen VPS (öffentlich erreichbar, HTTPS) vermittelt zwischen Claude und den Displays.

## Begründung
Claude erreicht nur öffentliche Endpunkte; die Displays verbinden sich ausgehend. Volle Kontrolle über Daten und Software.

## Alternativen
- Server im Heimnetz mit Portfreigabe/DynDNS: öffnet das Heimnetz.
- Tunneldienst (z. B. Cloudflare Tunnel, Tailscale Funnel) auf einem Heimserver: Abhängigkeit von Drittanbieter.
- Managed Pub/Sub-Dienst: Drittanbieter, weniger Kontrolle.
