// @ts-check
// Display client entry point. Served by the relay under /display/.
// Token: open /display/#token=<display token> once; stored per slot (/display/?slot=<name> for several windows).
import { Connection } from "./connection.js";
import { View } from "./view.js";

const BUILD = document.querySelector('meta[name="client-build"]')?.getAttribute("content") ?? "dev";
const slot = new URLSearchParams(location.search).get("slot") || "default";
const storageKey = `ki-display:token:${slot}`;
const reloadKey = `ki-display:reloaded-for:${slot}`;

/** Reads the token from the URL fragment (then removes it from the address) or from storage. */
function readToken() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.has("reset")) localStorage.removeItem(storageKey);
  const fromHash = params.get("token");
  if (fromHash) localStorage.setItem(storageKey, fromHash);
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  return localStorage.getItem(storageKey);
}

/** @returns {import("./connection.js").DeviceInfo} */
function deviceInfo() {
  return {
    viewportWidth: innerWidth,
    viewportHeight: innerHeight,
    devicePixelRatio,
    touch: navigator.maxTouchPoints > 0,
    client: `ki-display-web/${BUILD}`,
  };
}

/** Reloads once per new client build announced by the relay. */
function reloadForUpdate(/** @type {string} */ build) {
  if (BUILD === build || sessionStorage.getItem(reloadKey) === build) return;
  sessionStorage.setItem(reloadKey, build);
  location.reload();
}

/** Keeps tablets and laptops from dimming the screen. */
async function keepAwake() {
  try {
    if ("wakeLock" in navigator && document.visibilityState === "visible") await navigator.wakeLock.request("screen");
  } catch {
    // not supported or not allowed
  }
}

function setupFullscreenButton() {
  const button = document.getElementById("fullscreen");
  if (!button || !document.fullscreenEnabled) return;
  const update = () => (button.hidden = Boolean(document.fullscreenElement));
  button.addEventListener("click", () => document.documentElement.requestFullscreen().catch(() => {}));
  document.addEventListener("fullscreenchange", update);
  update();
}

function main() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  const view = new View();
  setupFullscreenButton();
  keepAwake();
  document.addEventListener("visibilitychange", keepAwake);

  const token = readToken();
  if (!token) {
    view.showSetup((value) => {
      localStorage.setItem(storageKey, value);
      location.reload();
    });
    return;
  }

  const wsUrl = new URL("/ws", location.href);
  wsUrl.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const connection = new Connection({
    url: wsUrl.href,
    token,
    getDevice: deviceInfo,
    onState: (state) => view.setState(state),
    onWelcome: (msg) => {
      view.setLabel(msg.label);
      if (BUILD !== "dev") reloadForUpdate(msg.clientBuild);
    },
    onShow: (msg) => view.show(msg.url),
    onStatus: async (msg) => {
      view.showStatus(msg);
      return { ok: true };
    },
    // Screen power is handled by a local helper on the Pi (roadmap step 4); browsers cannot switch screens.
    onPower: async () => ({ ok: false, detail: "Bildschirmsteuerung auf diesem Gerät nicht verfügbar" }),
  });

  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => connection.sendDevice(deviceInfo()), 500);
  });

  connection.start();
}

main();
