// @ts-check
/** @typedef {import("./connection.js").CommandResult} CommandResult */
/** @typedef {import("./connection.js").ConnectionState} ConnectionState */
/** @typedef {import("./connection.js").StatusMessage} StatusMessage */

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
    this.overlay = byId("overlay");
    this.overlayIcon = byId("overlay-icon");
    this.overlayTitle = byId("overlay-title");
    this.overlayText = byId("overlay-text");
    this.overlayProgress = byId("overlay-progress");
    this.overlayBar = byId("overlay-bar");
    this.overlayMeta = byId("overlay-meta");
    /** Local timestamp corresponding to the start of the current work (for the elapsed-time display). */
    this.workStartedAt = 0;
    /** @type {{ step: number, total: number } | null} */
    this.steps = null;
    this.sequence = 0;
    this.tick();
    setInterval(() => this.tick(), 1000);
  }

  tick() {
    this.clock.textContent = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    if (!this.overlay.hidden && this.overlay.dataset.state === "working") {
      const seconds = Math.floor((Date.now() - this.workStartedAt) / 1000);
      const prefix = this.steps ? `Schritt ${this.steps.step} von ${this.steps.total} · ` : "";
      this.overlayMeta.textContent = `${prefix}seit ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} min`;
    }
  }

  /**
   * Full-screen waiting or error screen covering the current content.
   * @param {StatusMessage} msg
   */
  showStatus(msg) {
    this.overlay.hidden = false;
    this.overlay.dataset.state = msg.state;
    this.overlayText.textContent = msg.text;
    if (msg.state === "working") {
      this.workStartedAt = Date.now() - msg.elapsedMs;
      this.overlayIcon.className = "spinner";
      this.overlayIcon.textContent = "";
      this.overlayTitle.textContent = "Claude arbeitet …";
      const steps = msg.step && msg.totalSteps ? { step: Math.min(msg.step, msg.totalSteps), total: msg.totalSteps } : null;
      this.steps = steps;
      this.overlayProgress.hidden = !steps;
      if (steps) this.overlayBar.style.width = `${Math.round((steps.step / steps.total) * 100)}%`;
      this.tick();
    } else {
      this.showErrorScreen(msg.text);
    }
  }

  /** @param {string} text */
  showErrorScreen(text) {
    this.overlay.hidden = false;
    this.overlay.dataset.state = "error";
    this.overlayIcon.className = "error-icon";
    this.overlayIcon.textContent = "!";
    this.overlayTitle.textContent = "Es ist ein Problem aufgetreten";
    this.overlayText.textContent = text;
    this.overlayProgress.hidden = true;
    this.overlayMeta.textContent = new Date().toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
  }

  hideOverlay() {
    this.overlay.hidden = true;
    delete this.overlay.dataset.state;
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
    const result = await this.load(url);
    if (!result.ok) this.showErrorScreen(`Der Inhalt konnte nicht angezeigt werden: ${result.detail}`);
    return result;
  }

  /**
   * @param {string} url
   * @returns {Promise<CommandResult>}
   */
  async load(url) {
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
    this.hideOverlay();
    return { ok: true };
  }
}
