# CLAUDE.md — KI-Display

## Project overview
KI-Display shows content from Claude sessions (Claude Code on the web, Claude chat) on screens in the user's home, e.g. "show me the result in the kitchen".
First use case: co-programming with public repositories. Personal data (mail, calendar) is out of scope for now.

Components:
- **Relay** (user's VPS, public, HTTPS): remote MCP server (HTTP) with tools `show_html`, `show_url`, `show_status`, `list_displays`, `power`; stores every content item under an ID (history, latest state) and serves it with a Content-Security-Policy; pushes only URLs to displays via WebSocket and returns their ack (`shown` / `error`) to the caller.
- **Display client** (one Raspberry Pi 4/5 per screen): Raspberry Pi OS Lite, cage + Chromium kiosk, client page with WebSocket, auto-reconnect, sandboxed iframe (`allow-scripts`, no `allow-same-origin`), small HDMI-CEC service, systemd watchdog. Outbound connections only.

Relay stack (decision 0015): TypeScript on Node.js LTS, `@modelcontextprotocol/sdk`, Fastify + `@fastify/websocket`, `better-sqlite3`, Caddy (TLS) with a domain.

Full concept: `docs/concept.md`. Decisions: `docs/decisions/`. Plan: `docs/roadmap.md`.

## Directory structure
```
CLAUDE.md                 this file (rules for Claude)
README.md                 public project description (German), always current
LICENSE                   0BSD (decision 0022)
docs/
  concept.md              goal, architecture, data flow, security model, stages
  roadmap.md              milestones with acceptance criteria
  setup-vps.md            step-by-step VPS setup (user executes)
  setup-pi.md             step-by-step Pi setup (user executes)
  setup-display.md        add a display on any browser device (user executes)
  setup-connector.md      add the relay as claude.ai connector (user executes)
  operations.md           actual state, updates, monitoring, troubleshooting
  decisions/              one file per decision (NNNN-short-title.md)
relay/                    relay + MCP server (TypeScript)
  src/                    index.ts (entry), server.ts (routes), mcp.ts (tools), hub.ts (WebSocket), service.ts,
                          store.ts (SQLite), tokens.ts, config.ts, client.ts (serves display client),
                          protocol.ts (display protocol types), cli.ts (admin CLI), verify/ (deployment checks)
  test/                   vitest integration tests (simulated displays)
  deploy/                 systemd unit, Caddyfile, admin wrapper, update.sh, check-host.sh
display-client/           display client (plain JS ES modules + JSDoc, no build), served by the relay at /display/
pi/                       (planned) Pi system files: CEC service, systemd units, kiosk config
```
Update this section when directories are added.

## Language rules
- English: this file, everything under `docs/` (Claude's self-organization), source code identifiers and code comments.
- German: README, all UI text, and all chat answers/instructions to the user (translate setup steps from `docs/setup-*.md` when handing them over).
- The user does not read `docs/` directly; they ask Claude about its contents.

## Working rules
1. **The user works only via Claude Code on the web in this repo.** No local tooling on their side beyond executing setup guides on VPS/Pi.
2. **Document decisions.** Every architectural or technology decision gets a file in `docs/decisions/` (Status, Date, Context, Decision, Rationale, Alternatives). Superseded decisions are not deleted; mark them `Status: superseded by NNNN`. Update `docs/concept.md` if the concept changes.
3. **Do not decide on the user's behalf.** When options exist, propose 2–3 with a recommendation; record the decision only after the user chooses.
4. **Setup feedback loop.** The user sets up VPS and Pis manually:
   - Claude writes numbered step-by-step guides (`docs/setup-*.md`), each step with the command, expected result and a check.
   - The user reports results/errors (step number + output).
   - Claude fixes the guide and records the actual state in `docs/operations.md` (what is installed, which versions, which steps were done, known deviations).
   - After setup, Claude verifies the production endpoints itself with the deployment test suite (decision 0016) and records the result. A setup milestone is accepted only when this verification passes.
   - Every development step must ship the guide updates and deployment checks needed to roll it out.
   - Verification scope: only what the relay strictly needs and other applications cannot legitimately change; never check general host settings (SSH, firewall, other ports, updates) – the VPS is shared with other applications.
5. **No secrets in the repo.** No tokens, passwords, IP addresses, hostnames of private infrastructure, or personal data. Use placeholders (`<VPS_HOST>`, `<CALLER_TOKEN>`, `<DISPLAY_TOKEN_KUECHE>`) and `.env.example`. Real values live only in `.env` files on the machines (gitignored).
6. **Keep the roadmap current.** Mark milestones done only when their acceptance criterion is met and confirmed.
7. **Keep the README current.** The repo is public (decision 0022); `README.md` is its entry point. Every extension (new tool, feature, component, setup guide, roadmap status change) also updates the README so it always reflects the current state.
8. Keep explanations short and precise.

## Relay development
```
cd relay && npm ci
npm test                 # integration tests incl. deployment checks; browser E2E tests (Playwright, skipped if unavailable)
npm run typecheck        # relay TS + display client JSDoc (tsconfig.client.json)
npm run build && npm start
VERIFY_BASE_URL=https://<DOMAIN> npm run verify:deployment   # production checks (decision 0016)
```
Admin CLI and its output are German (UI text); MCP tool descriptions are English (read by Claude).

## Git
Develop on the branch given by the session; commit with clear messages; no PRs unless asked.
