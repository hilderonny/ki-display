# Glossary

German domain term ↔ identifier ↔ UI label. Add a row whenever a new domain term gets an identifier.

| German term | Identifier | UI label | Meaning |
|---|---|---|---|
| Display | `display`, display name e.g. `kueche` | Display | one screen (browser window, tablet, Pi); name `a–z 0–9 -` |
| Bezeichnung | `label` | e.g. „Küche“ | human-readable display name shown on the idle screen |
| Profil | `profile` (`widthPx`, `heightPx`, `viewingDistanceM`, `input`) | – | what Claude designs content for |
| Eingabe | `input`: `none` \| `touch` \| `remote` | – | input capability of a display |
| Geräteinfo | `device` | – | viewport/DPR/touch reported by the client |
| Inhalt | content, `contentId`, `/c/<id>` | – | one stored HTML or URL item |
| Verlauf | history | – | last 100 content items per display |
| Aufrufer | `caller` token `kdc_…` | Aufrufer | Claude connector or test client |
| Display-Token | `display` token `kdd_…` | – | credential of one display |
| Prüfzugang | `verifier` token `kdv_…` | Prüfzugang | deployment checks only |
| Prüf-Display | `_verify` | Prüf-Display | hidden probe display of the checks |
| Wartebildschirm | `show_status` `state: working` | „Claude arbeitet …“ | shown while Claude prepares content |
| Fehlerbildschirm | `show_status` `state: error` | „Es ist ein Problem aufgetreten“ | failure shown on the display |
| Ruhebildschirm | idle screen | Uhr, Bezeichnung, „Verbunden – bereit“ | display without content |
| Steckplatz | `slot` | – | storage key so several displays share one browser |
| Kopplung | pairing (`add_display`, planned) | Kopplungscode | M5b |
| Bestätigung | `ack` (`shown` / `error`) | – | display's reply to `show` |
| Relay | relay | – | server on the VPS |
