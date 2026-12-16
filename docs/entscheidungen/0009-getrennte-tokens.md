# 0009 – Getrennte Tokens für Aufrufer und je Display

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Zwei Arten von Clients: Aufrufer (Claude-Connector) und Displays.

## Entscheidung
Getrennte Tokens: eines (oder mehrere) für Aufrufer, je Display ein eigenes Token.

## Begründung
Ein kompromittiertes Display kann keine Inhalte auf anderen Displays anzeigen und lässt sich einzeln widerrufen. Rollen sind klar getrennt.

## Alternativen
- Ein gemeinsames Token: einfach, aber kein Widerruf einzelner Geräte.
- Client-Zertifikate (mTLS) für Displays: sicherer, aber aufwendiger in Einrichtung und Erneuerung.

## Offen
Ob der Claude-Connector ein statisches Bearer-Token unterstützt oder OAuth benötigt, wird in Roadmap-Schritt 5 geklärt.
