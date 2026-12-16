# 0001 – Arbeitsweise

- **Status:** angenommen
- **Datum:** 2026-12-16

## Kontext
Der Nutzer arbeitet ausschließlich mit Claude Code im Web in diesem Repo. Claude hat keinen Zugriff auf VPS und Pis.

## Entscheidung
- Entwicklung und Dokumentation nur über dieses Repo.
- Konzepte und Entscheidungen werden im Repo dokumentiert (`docs/`).
- VPS und Pis richtet der Nutzer manuell nach Schritt-für-Schritt-Anleitungen ein, die Claude schreibt. Der Nutzer meldet Ergebnisse/Fehler zurück; Claude korrigiert die Anleitung und pflegt den Ist-Stand in `docs/betrieb.md`.

## Begründung
Nachvollziehbarkeit über Sitzungen hinweg (jede neue Sitzung startet ohne Gedächtnis), kein Fernzugriff von Claude auf Infrastruktur nötig, Anleitungen werden durch reale Durchläufe geprüft.

## Alternativen
- Claude richtet per SSH ein: würde Zugangsdaten in der Cloud-Sitzung erfordern.
- Automatisierung per Ansible/cloud-init: später möglich, wenn die Schritte stabil sind.
