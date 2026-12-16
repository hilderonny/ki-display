# 0002 – Keine Geheimnisse im Repo

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Das Repo wird in Cloud-Sitzungen geklont und ist potenziell öffentlich.

## Entscheidung
Keine Tokens, Passwörter, IP-Adressen oder privaten Hostnamen im Repo. Nur Platzhalter (`<VPS_HOST>`, `<CALLER_TOKEN>` …) und `.env.example`. Echte Werte nur in `.env` auf den Geräten (per `.gitignore` ausgeschlossen).

## Begründung
Git-Verlauf ist dauerhaft; einmal eingecheckte Geheimnisse gelten als kompromittiert.

## Alternativen
- Verschlüsselte Geheimnisse im Repo (sops, git-crypt): mehr Aufwand, Schlüsselverwaltung nötig; für den Umfang unnötig.
