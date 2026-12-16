# Connector setup (claude.ai)

> Executed by the user; Claude hands steps over in German. Decision 0020.

## 1. Caller token on the VPS
```sh
sudo ki-display-admin caller add claude
```
- Prints token and the connector settings (URL, header, value).

## 2. Add the connector in claude.ai
- Open https://claude.ai/customize/connectors (redirects to the "Plugins" settings page as of 2026-12) → "Hinzufügen" → custom connector.
- Connectors are read when a session starts: test in a **new** chat / new Claude Code session.
- Name: `KI-Display`; URL: `https://<DOMAIN>/mcp`.
- Authentication: "API key" / request header: header `Authorization`, value `Bearer kdc_…` (scheme must be typed, Claude sends the value verbatim).
- Changing auth later: remove and re-add the connector.

## 3. Check
- New chat in claude.ai: the connector shows tools `list_displays`, `show_html`, `show_url`, `power`; asking "Welche Displays gibt es?" calls `list_displays`.
- New Claude Code web session: check whether the connector tools are available (open question in 0020 context).
- Relay side: `sudo ki-display-admin caller list` shows `zuletzt benutzt` updated.

## After relay updates that add or change tools

claude.ai caches a connector's tool list. New tools (e.g. `show_status`, added in PR #6) do not appear until the connector is disconnected and reconnected in settings (Plugins → KI-Display). Then test in a new chat. Observed 2026-12-17.
