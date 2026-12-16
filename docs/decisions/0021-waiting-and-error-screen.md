# 0021 – Waiting and error screen (`show_status`)

- **Status:** accepted
- **Date:** 2026-12-17

## Context
Generating content can take seconds to minutes; the display showed nothing meanwhile. The relay only learns about a request when `show_html` is called (Claude writes the whole HTML first), so it cannot detect work or progress by itself. Claude-side failures (internal error, usage limit, full context, aborted request) are never reported to the relay.

## Decision
- New MCP tool `show_status(display, text, state = working|error, step?, totalSteps?, expectedSeconds?)`; server instructions tell Claude to call it before longer work, per step, and with `error` on failure.
- Display: **full-screen** waiting screen (user choice "B") covering the previous content: spinner, "Claude arbeitet …", text, step progress bar, elapsed time. Error screen: "Es ist ein Problem aufgetreten" + text + timestamp.
- The next `show_html`/`show_url` replaces it.
- **Silence detection:** without new status/content within 2 × expectedSeconds (default 60 s), clamped to 3–15 min (`STATUS_TIMEOUT_MIN_MS`/`MAX_MS`), the relay switches the display to "Keine Rückmeldung von Claude seit N Minuten" with possible causes.
- Other errors shown instead of previous content: relay rejection (too large), display-side load failure/timeout.
- Active status is kept in relay memory and re-sent on reconnect (instead of the latest content); `list_displays` reports it. Lost on relay restart (then latest content is shown).

## Rationale
Visible feedback for long requests; failures that cannot be reported are at least detected by timeout.

## Alternatives
- Bottom bar over the previous content ("A"): previous content stays readable; user preferred full screen.
- Real progress percentage: impossible, the generation of tool input is not observable.
- Limitation accepted: if Claude does not call `show_status`, no waiting screen appears.
