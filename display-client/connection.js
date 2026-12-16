// @ts-check
/** @typedef {import("../relay/src/protocol.js").ServerMessage} ServerMessage */
/** @typedef {import("../relay/src/protocol.js").ClientMessage} ClientMessage */
/** @typedef {import("../relay/src/protocol.js").DeviceInfo} DeviceInfo */
/** @typedef {Extract<ServerMessage, { type: "welcome" }>} WelcomeMessage */
/** @typedef {Extract<ServerMessage, { type: "show" }>} ShowMessage */
/** @typedef {Extract<ServerMessage, { type: "power" }>} PowerMessage */
/** @typedef {Extract<ServerMessage, { type: "status" }>} StatusMessage */
/** @typedef {{ ok: boolean, detail?: string }} CommandResult */
/** @typedef {"connecting" | "connected" | "disconnected" | "unauthorized" | "replaced"} ConnectionState */

const HELLO_TIMEOUT_MS = 15000;
const MAX_BACKOFF_MS = 30000;
const UNAUTHORIZED_RETRY_MS = 60000;

/**
 * @typedef {object} ConnectionOptions
 * @property {string} url WebSocket URL of the relay
 * @property {string} token display token
 * @property {() => DeviceInfo} getDevice
 * @property {(msg: WelcomeMessage) => void} onWelcome
 * @property {(msg: ShowMessage) => Promise<CommandResult>} onShow
 * @property {(msg: PowerMessage) => Promise<CommandResult>} onPower
 * @property {(msg: StatusMessage) => Promise<CommandResult>} onStatus
 * @property {(state: ConnectionState, detail?: string) => void} onState
 */

/** WebSocket connection to the relay with automatic reconnect and liveness watchdog. */
export class Connection {
  /** @param {ConnectionOptions} options */
  constructor(options) {
    this.options = options;
    /** @type {WebSocket | null} */
    this.socket = null;
    this.attempts = 0;
    this.lastSeen = 0;
    this.silenceLimitMs = HELLO_TIMEOUT_MS;
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    this.retryTimer = undefined;
    this.stopped = false;
    setInterval(() => this.checkLiveness(), 5000);
    addEventListener("online", () => this.reconnectNow());
    // Cable unplugged / Wi-Fi lost: the OS keeps the TCP connection open silently, so react to the browser's offline event.
    addEventListener("offline", () => this.abandon());
  }

  start() {
    this.stopped = false;
    this.connect();
  }

  reconnectNow() {
    if (this.socket || this.stopped) return;
    clearTimeout(this.retryTimer);
    this.connect();
  }

  connect() {
    this.options.onState("connecting");
    const socket = new WebSocket(this.options.url);
    this.socket = socket;
    this.lastSeen = Date.now();
    this.silenceLimitMs = HELLO_TIMEOUT_MS;
    socket.addEventListener("open", () => {
      this.send({ type: "hello", token: this.options.token, device: this.options.getDevice() });
    });
    socket.addEventListener("message", (event) => this.handleMessage(event.data));
    socket.addEventListener("close", (event) => this.handleClose(socket, event.code));
  }

  /** @param {unknown} data */
  handleMessage(data) {
    this.lastSeen = Date.now();
    /** @type {ServerMessage} */
    let msg;
    try {
      msg = JSON.parse(String(data));
    } catch {
      return;
    }
    switch (msg.type) {
      case "welcome":
        this.attempts = 0;
        this.silenceLimitMs = Math.max(msg.pingIntervalMs * 2.5, 10000);
        this.options.onState("connected");
        this.options.onWelcome(msg);
        break;
      case "show":
        this.answer(msg.requestId, this.options.onShow(msg));
        break;
      case "power":
        this.answer(msg.requestId, this.options.onPower(msg));
        break;
      case "status":
        this.answer(msg.requestId, this.options.onStatus(msg));
        break;
      default:
        break;
    }
  }

  /**
   * @param {string} requestId
   * @param {Promise<CommandResult>} result
   */
  answer(requestId, result) {
    result
      .catch((error) => ({ ok: false, detail: String(error) }))
      .then((r) => this.send({ type: "ack", requestId, ok: r.ok, detail: r.detail }));
  }

  /**
   * @param {WebSocket} socket
   * @param {number} code
   */
  handleClose(socket, code) {
    if (this.socket !== socket) return; // already abandoned
    this.socket = null;
    this.scheduleReconnect(code);
  }

  /**
   * Gives up the current socket immediately without waiting for its close event
   * (a dead TCP connection may take minutes to report closure).
   */
  abandon() {
    const socket = this.socket;
    if (!socket) return;
    this.socket = null;
    try {
      socket.close();
    } catch {
      // ignore
    }
    this.scheduleReconnect(1006);
  }

  /** @param {number} code */
  scheduleReconnect(code) {
    clearTimeout(this.retryTimer);
    if (code === 4000) {
      // Another window/device took over this display; fighting back would loop.
      this.stopped = true;
      this.options.onState("replaced");
      return;
    }
    let delay;
    if (code === 4401) {
      this.options.onState("unauthorized");
      delay = UNAUTHORIZED_RETRY_MS;
    } else {
      this.options.onState("disconnected");
      const base = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** this.attempts);
      delay = base * (0.5 + Math.random() / 2);
      this.attempts++;
    }
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  checkLiveness() {
    if (this.socket && Date.now() - this.lastSeen > this.silenceLimitMs) {
      // Dead connection (e.g. network change without close event): force reconnect.
      this.abandon();
    }
  }

  /** @param {ClientMessage} msg */
  send(msg) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(msg));
  }

  /** @param {DeviceInfo} device */
  sendDevice(device) {
    this.send({ type: "device", device });
  }
}
