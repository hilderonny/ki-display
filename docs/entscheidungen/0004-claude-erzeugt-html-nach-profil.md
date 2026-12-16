# 0004 – Claude erzeugt vollständiges HTML nach Display-Profil

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Bildschirme unterscheiden sich in Größe, Abstand und Bedienbarkeit.

## Entscheidung
Claude erzeugt vollständige HTML-Dokumente (Ressourcen inline oder per CDN). Gestaltung richtet sich nach dem Display-Profil (Auflösung, Betrachtungsabstand, Eingabemöglichkeit), das `list_displays` liefert.

## Begründung
Maximale Gestaltungsfreiheit, kein Vorlagensystem nötig; das Profil ermöglicht gut lesbare Ausgabe je Bildschirm.

## Alternativen
- Feste Vorlagen/Widgets mit Daten: einheitlicher, aber unflexibel.
- Markdown rendern: einfach, aber begrenzt (keine Diagramme/Interaktion).
