# CLAUDE.md — KI-Display

## Project overview
KI-Display shows content from Claude sessions (Claude Code on the web, Claude chat) on screens in the user's home, e.g. "show me the result in the kitchen".
First use case: co-programming with public repositories. Personal data (mail, calendar) is out of scope for now.

Components:
- **Relay** (user's VPS, public, HTTPS): remote MCP server (HTTP) with tools `show_html`, `show_url`, `list_displays`, `power`; stores every content item under an ID (history, latest state) and serves it with a Content-Security-Policy; pushes only URLs to displays via WebSocket and returns their ack (`shown` / `error`) to the caller.
- **Display client** (one Raspberry Pi 4/5 per screen): Raspberry Pi OS Lite, cage + Chromium kiosk, client page with WebSocket, auto-reconnect, sandboxed iframe (`allow-scripts`, no `allow-same-origin`), small HDMI-CEC service, systemd watchdog. Outbound connections only.

Full concept: `docs/konzept.md`. Decisions: `docs/entscheidungen/`. Plan: `docs/roadmap.md`.

## Directory structure
```
CLAUDE.md                 this file (rules for Claude)
README.md                 short project description (German)
docs/
  konzept.md              goal, architecture, data flow, security model, stages
  roadmap.md              milestones with acceptance criteria
  setup-vps.md            step-by-step VPS setup (user executes)
  setup-pi.md             step-by-step Pi setup (user executes)
  betrieb.md              operations: updates, monitoring, troubleshooting, current state
  entscheidungen/         one file per decision (NNNN-kurztitel.md)
relay/                    (planned) relay + MCP server source
display-client/           (planned) client page running in Chromium on the Pi
pi/                       (planned) Pi system files: CEC service, systemd units, kiosk config
```
Update this section when directories are added.

## Language rules
- German: README, all UI text, user-facing docs (`docs/*.md` incl. setup guides, roadmap, decisions).
- English: this file, internal notes Claude keeps for itself, source code identifiers and code comments.

## Working rules
1. **The user works only via Claude Code on the web in this repo.** No local tooling on their side beyond executing setup guides on VPS/Pi.
2. **Document decisions.** Every architectural or technology decision gets a file in `docs/entscheidungen/` (Kontext, Entscheidung, Begründung, Alternativen, Status). Superseded decisions are not deleted; mark them `Status: Ersetzt durch NNNN`. Update `docs/konzept.md` if the concept changes.
3. **Do not decide on the user's behalf.** When options exist, propose 2–3 with a recommendation; record the decision only after the user chooses.
4. **Setup feedback loop.** The user sets up VPS and Pis manually:
   - Claude writes numbered step-by-step guides (`docs/setup-*.md`), each step with the command, expected result and a check.
   - The user reports results/errors (step number + output).
   - Claude fixes the guide and records the actual state ("Ist-Stand") in `docs/betrieb.md` (what is installed, which versions, which steps were done, known deviations).
5. **No secrets in the repo.** No tokens, passwords, IP addresses, hostnames of private infrastructure, or personal data. Use placeholders (`<VPS_HOST>`, `<CALLER_TOKEN>`, `<DISPLAY_TOKEN_KUECHE>`) and `.env.example`. Real values live only in `.env` files on the machines (gitignored).
6. **Keep the roadmap current.** Mark milestones done only when their acceptance criterion is met and confirmed.
7. Keep explanations short and precise.

## Git
Develop on the branch given by the session; commit with clear messages; no PRs unless asked.
