# KI-Display concept

## 1. Goal
Claude sessions (Claude Code on the web, Claude chat) can show content on screens in the user's home: "Show me the result in the kitchen."

- **First use case:** co-programming with public repos (results, diagrams, test output, previews).
- **Excluded for now:** personal data (mail, calendar, contacts).

## 2. Architecture

```
 Claude (web/chat)
      │  MCP over HTTPS (caller token)
      ▼
 ┌──────────── Relay (VPS, public, HTTPS) ─────────────────┐
 │  MCP server: show_html, show_url, show_status,          │
 │              list_displays, power                       │
 │  Content store: ID → HTML (history, latest state)       │
 │  Serving /c/<id> with Content-Security-Policy           │
 │  WebSocket hub for displays (token per device)          │
 └─────────────────────────────────────────────────────────┘
      ▲  WebSocket (outbound from Pi)   ▲  HTTPS fetch of content
      │                                 │
 ┌──────── Raspberry Pi per screen ────────────┐
 │  cage + Chromium (kiosk)                    │
 │   └─ client page: WebSocket, reconnect,     │
 │      sandboxed iframe for content           │
 │  CEC service (screen on/off)                │
 │  systemd watchdog                           │
 └─────────────────────────────────────────────┘
```

### 2.1 Content
Claude generates **complete HTML** (resources inline or via CDN), designed for the target's **display profile**:
- resolution / aspect ratio
- viewing distance (drives font and element size)
- input capability (none / touch / remote via CEC)

### 2.2 Relay (VPS)
- **MCP server** (remote, HTTP transport) with tools:
  - `show_html(display, html, title?)` – store HTML and show it
  - `show_url(display, url)` – show an external URL
  - `list_displays()` – displays with profile and online status
  - `power(display, on|off)` – switch screen via HDMI-CEC
  - `show_status(display, text, state, step?, totalSteps?, expectedSeconds?)` – full-screen waiting/error screen; silence timeout → "Keine Rückmeldung von Claude" (decision 0021)
- **Store:** every content item under an ID; history per display; latest state is restored after restart/reconnect.
- **Serving** stored content with a restrictive Content-Security-Policy.
- **WebSocket hub:** sends displays only the content URL, never the HTML itself.

### 2.3 Display (any browser; primary: Raspberry Pi 4/5)
Displays are any browser devices (Pi kiosk, tablets, browser windows on PC monitors), added/removed dynamically. The client page is served by the relay at `/display/` with a service worker (decision 0018). Pi specifics:
- Raspberry Pi OS Lite, **cage** (Wayland kiosk compositor) + **Chromium** in kiosk mode.
- **Client page:** WebSocket to relay, auto-reconnect, loads content into a **sandboxed iframe** (`sandbox="allow-scripts"`, no `allow-same-origin`), reports `shown`/`error`.
- **CEC service:** small local service switching the screen via HDMI-CEC.
- **systemd watchdog:** restarts kiosk/services when hung.
- **Outbound connections only**, no open ports.

UI text on the display is German.

### 2.4 Relay endpoints (implemented, steps 1 and 3)
| Endpoint | Purpose | Auth |
|---|---|---|
| `GET /health` | liveness + version | none |
| `POST /mcp` | MCP (stateless Streamable HTTP) | caller or verifier token |
| `GET /ws` | display WebSocket | display/verifier token via header or `hello` |
| `GET /c/<id>` | stored HTML with content CSP | none (unguessable ID) |
| `GET /display/` | display client (static, service worker) | none; token via `#token=` fragment, sent in `hello` |

Details: decisions 0017, 0018; protocol types: `relay/src/protocol.ts`.

## 3. Data flow (example `show_html`)
1. Claude calls `show_html(display="kueche", html=…)` with the caller token.
2. Relay checks token, stores HTML under a new ID, marks it as latest state of "kueche".
3. Relay sends `{type: "show", requestId, contentId, url, title?}` via WebSocket to the display.
4. Client loads `url` into the sandboxed iframe.
5. Client replies `{type: "ack", requestId, ok, detail?}`.
6. Relay returns the result to Claude as the tool result (timeout or display offline → corresponding message).

`power` works the same way: relay → WebSocket → client → CEC service → ack.

## 4. Security model
| Threat | Mitigation |
|---|---|
| Unauthorized MCP calls | caller token (Bearer), HTTPS only |
| Rogue device poses as display | separate revocable token per display |
| Displayed HTML attacks relay/client | sandboxed iframe without `allow-same-origin` (opaque origin, no access to client page, cookies, storage); CSP on serving |
| Content exfiltrates data | CSP limits connections to HTTPS (CDNs allowed, decision 0017); only non-sensitive content for now (public repos) |
| Attack on Pi from network | outbound connections only, no open ports |
| Secrets in repo | placeholders and `.env.example` only |
| Guessing content URLs | unguessable IDs (open: additionally signed, short-lived URLs) |

**Open questions**
- Screen power on the Pi: how the browser client and the local CEC helper connect (step 4).
- Protection of content URLs (ID only vs. signed).

## 5. Stages
1. **Base (current):** show HTML/URLs, waiting/error screen, screen on/off, public content.
2. **Back channel from display:** input (touch, remote) back to Claude or a waiting caller, e.g. "next", selection, confirmation.
3. **Personal data, pattern "cloud plans, local executes":** Claude produces only a template/plan (e.g. "show the next 3 appointments like this"); a local service in the home network fetches the data and fills the template. Personal data never leaves the home network and never passes the relay.
4. **Voice assistant (roadmap step 7):** the Pi's microphone array becomes a voice entry point. Requirements from the user: custom wake words; LLM backend selectable between Claude, Hermes Agent (Nous Research) and local systems (Ollama, LM Studio, vLLM). Pipeline outline: wake word → speech-to-text → LLM → text-to-speech, optional output to a display via the relay. Open decisions: wake word engine (e.g. openWakeWord with custom-trained models), STT/TTS (e.g. Whisper/Piper, local vs. cloud), where the pipeline runs (Pi vs. home server), backend abstraction (likely two adapters: Anthropic Messages API for Claude, OpenAI-compatible `/v1/chat/completions` for Hermes Agent – its built-in API server, default port 8642, key via `API_SERVER_KEY` – and Ollama/LM Studio/vLLM), and whether the voice path may use personal data (stage 3 rules apply).
