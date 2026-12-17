# Spezifikation

_Fachliche Vorgabe des Auftraggebers, maßgeblich. Claude ändert sie nur auf ausdrücklichen Wunsch. Zusammengeführt am 2026-12-17 aus dem bisherigen Konzept und der Roadmap (Entscheidung 0023)._

## Ziel und Nutzer
Claude-Sitzungen (claude.ai-Chat, Claude Code im Web) zeigen Inhalte auf Bildschirmen im Zuhause des Auftraggebers: „Zeig mir das Ergebnis in der Küche.“ Erster Anwendungsfall: Co-Programmierung mit öffentlichen Repositories (Ergebnisse, Diagramme, Testausgaben, Vorschauen).

## Funktionen
- Claude kann Displays auflisten (mit Profil: Auflösung, Betrachtungsabstand, Eingabe), HTML oder eine URL anzeigen, einen Warte-/Fehlerbildschirm zeigen und den Bildschirm ein-/ausschalten.
- Claude erzeugt vollständiges HTML passend zum Profil des Ziel-Displays.
- Jeder Inhalt wird gespeichert (Verlauf, letzter Stand); nach Neustart oder Verbindungsabbruch erscheint der letzte Stand wieder.
- Das Display bestätigt die Anzeige; Claude erfährt Erfolg oder Fehler.
- Displays sind beliebige Browser-Geräte (PC-Fenster, Tablets) oder ein Raspberry Pi im Kiosk-Modus; sie kommen und gehen dynamisch.
- Oberflächentexte sind deutsch.

## Abgrenzung (nicht bauen)
- Keine persönlichen Daten (Mail, Kalender, Kontakte), bis Ausbaustufe 3 umgesetzt ist.
- Keine eingehenden Verbindungen zu Geräten im Heimnetz.
- Keine Geheimnisse im Repository.

## Technische Vorgaben
- Relay auf eigenem VPS mit Domain und HTTPS; die Einrichtung führt der Auftraggeber nach Schritt-für-Schritt-Anleitungen selbst aus.
- Der Auftraggeber arbeitet ausschließlich über Claude Code im Web in diesem Repository.
- Raspberry Pi 4/5 mit Raspberry Pi OS Lite für Fernseher.

## Ausbaustufen
1. **Basis (aktuell):** HTML/URLs anzeigen, Warte-/Fehlerbildschirm, Bildschirm ein/aus, öffentliche Inhalte.
2. **Rückkanal vom Display:** Eingaben (Touch, Fernbedienung) zurück an Claude, z. B. „weiter“, Auswahl, Bestätigung.
3. **Persönliche Daten nach dem Muster „Cloud plant, lokal führt aus“:** Claude liefert nur eine Vorlage; ein lokaler Dienst im Heimnetz holt die Daten und füllt sie ein. Persönliche Daten verlassen das Heimnetz nie und laufen nie über das Relay.
4. **Sprachassistent (M7):** siehe unten.

## Abnahmekriterien offener Meilensteine
- **M4 Raspberry Pi:** Pi startet unbeaufsichtigt in den Kiosk mit Client-Seite; CEC schaltet den Bildschirm ein/aus; Watchdog startet einen abgestürzten Kiosk neu; keine offenen Ports; `setup-pi.md` vollständig ausgeführt; Claudes Prüfung zeigt das Display online und bestätigend.
- **M5b Kopplung über Claude (Entscheidung 0019):** Neues Gerät ohne Token zeigt einen Kopplungscode; Claude koppelt es mit `add_display` (Token geht direkt ans Gerät, Profil aus den Geräteinfos) und entfernt es mit `remove_display`; abgelaufene/falsche Codes werden abgelehnt; Tests und Deployment-Prüfungen angepasst.
- **M6 Ende-zu-Ende-Test:** Aus einer Claude-Code-Sitzung „zeig das Ergebnis in der Küche“ → Inhalt erscheint auf dem Pi, Claude erhält `shown`; Bildschirm aus/an per `power`; Inhalt nach Pi-Neustart wiederhergestellt.
- **M7 Sprachassistent auf dem Pi:** Das vorhandene Mikrofon-Array hört auf ein **frei konfigurierbares Aktivierungswort** (änderbar ohne Codeänderung); die Anfrage wird transkribiert, an ein **wählbares Sprachmodell** geschickt – Claude (API), Hermes Agent (Nous Research) oder ein lokaler Server (Ollama, LM Studio, vLLM; OpenAI-kompatibel) – und per Sprache beantwortet; die Antwort kann zusätzlich über das Relay auf einem Display erscheinen; Wechsel des Modells nur per Konfiguration; keine Geheimnisse im Repo. Technik (Aktivierungswort-Erkennung, Spracherkennung, Sprachausgabe, Ort der Verarbeitung) wird vor der Umsetzung mit dem Auftraggeber entschieden. Technische Notizen: Hermes Agent bietet einen OpenAI-kompatiblen API-Server (Standardport 8642, Schlüssel über `API_SERVER_KEY`); wahrscheinlich zwei Adapter (Anthropic Messages API, OpenAI-kompatibel); für persönliche Daten gelten die Regeln der Ausbaustufe 3.
