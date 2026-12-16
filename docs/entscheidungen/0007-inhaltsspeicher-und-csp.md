# 0007 – Inhalte unter ID speichern, Auslieferung mit CSP

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Displays müssen Inhalte nach Neustart wiederherstellen; HTML stammt von einem Sprachmodell und ist nicht vertrauenswürdig.

## Entscheidung
Das Relay speichert jeden Inhalt unter einer (nicht erratbaren) ID, führt einen Verlauf und den letzten Stand je Display und liefert Inhalte mit einer restriktiven Content-Security-Policy aus.

## Begründung
Wiederherstellung und Nachvollziehbarkeit; CSP begrenzt, was Inhalte laden und wohin sie senden dürfen.

## Alternativen
- Nur flüchtig im Speicher: kein Verlauf, Verlust bei Neustart.
- HTML direkt per WebSocket an das Display: siehe 0008.
