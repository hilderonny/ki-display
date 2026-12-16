// @ts-check
/** @typedef {import("./connection.js").CommandResult} CommandResult */
/** @typedef {import("./connection.js").ConnectionState} ConnectionState */

const LOAD_TIMEOUT_MS = 10000;

/** @type {Record<ConnectionState, string>} */
const STATE_TEXT = {
  connecting: "Verbinde …",
  connected: "Verbunden – bereit",
  disconnected: "Keine Verbindung – verbinde neu …",
  unauthorized: "Token ungültig – bitte Display neu einrichten",
  replaced: "Von einem anderen Fenster übernommen – zum Wiederverbinden neu laden",
};

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

/** Screen output: idle screen, setup screen, status badge and content frames. */
export class View {
  constructor() {
    this.frames = byId("frames");
    this.idle = byId("idle");
    this.clock = byId("clock");
    this.label = byId("label");
    this.state = byId("state");
    this.badge = byId("badge");
    this.setup = byId("setup");
    this.sequence = 0;
    this.tickClock();
    setInterval(() => this.tickClock(), 1000);
  }

  tickClock() {
    this.clock.textContent = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  }

  /** @param {string} text */
  setLabel(text) {
    this.label.textContent = text;
    document.title = `KI-Display – ${text}`;
  }

  /** @param {ConnectionState} state */
  setState(state) {
    this.state.textContent = STATE_TEXT[state];
    const problem = state !== "connected" && state !== "connecting";
    this.badge.textContent = STATE_TEXT[state];
    this.badge.hidden = !problem;
  }

  /** @param {(token: string) => void} onSave */
  showSetup(onSave) {
    this.idle.hidden = true;
    this.setup.hidden = false;
    const input = /** @type {HTMLInputElement} */ (byId("token-input"));
    const save = () => {
      const token = input.value.trim();
      if (token) onSave(token);
    };
    byId("token-save").addEventListener("click", save);
    input.addEventListener("keydown", (e) => e.key === "Enter" && save());
    input.focus();
  }

  /**
   * Loads a URL into a new sandboxed iframe and swaps it in once loaded.
   * @param {string} url
   * @returns {Promise<CommandResult>}
   */
  async show(url) {
    const seq = ++this.sequence;
    const target = new URL(url, location.href);
    if (target.origin === location.origin) {
      // Own content: detect missing content before showing an error page.
      try {
        const res = await fetch(target, { method: "HEAD", cache: "no-store" });
        if (!res.ok) return { ok: false, detail: `Inhalt nicht verfügbar (HTTP ${res.status})` };
      } catch {
        return { ok: false, detail: "Inhalt nicht erreichbar" };
      }
    }
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.setAttribute("allow", "autoplay; fullscreen");
    frame.className = "loading";
    const loaded = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), LOAD_TIMEOUT_MS);
      frame.addEventListener("load", () => {
        clearTimeout(timer);
        resolve(true);
      }, { once: true });
    });
    frame.src = target.href;
    this.frames.append(frame);
    if (!(await loaded)) {
      frame.remove();
      return { ok: false, detail: "Zeitüberschreitung beim Laden" };
    }
    if (seq !== this.sequence) {
      frame.remove();
      return { ok: true, detail: "überholt durch neueren Inhalt" };
    }
    for (const old of Array.from(this.frames.children)) if (old !== frame) old.remove();
    frame.classList.remove("loading");
    this.idle.hidden = true;
    return { ok: true };
  }
}
