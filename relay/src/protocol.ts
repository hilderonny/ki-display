// WebSocket protocol between relay and display clients (JSON text frames).

export type PowerState = "on" | "off";

export type StatusState = "working" | "error";

export type InputMode = "none" | "touch" | "remote";

export interface DisplayProfile {
  widthPx: number;
  heightPx: number;
  /** Typical viewing distance in meters; drives font and element size. */
  viewingDistanceM: number;
  input: InputMode;
  notes?: string;
}

/** Actual device properties reported by the client (may differ from the configured profile). */
export interface DeviceInfo {
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
  touch: boolean;
  /** Free-form client identification, e.g. "ki-display-web/<build>" */
  client?: string;
}

/** Relay -> display */
export type ServerMessage =
  | {
      type: "welcome";
      display: string;
      label: string;
      profile: DisplayProfile;
      /** Build id of the display client files; clients reload when it differs from their own. */
      clientBuild: string;
      /** Interval of "ping" messages; clients reconnect when they stay silent too long. */
      pingIntervalMs: number;
    }
  | { type: "ping" }
  | { type: "show"; requestId: string; contentId: string; url: string; title?: string }
  | { type: "power"; requestId: string; state: PowerState }
  | {
      /** Full-screen waiting or error screen; replaced by the next "show". */
      type: "status";
      requestId: string;
      state: StatusState;
      text: string;
      step?: number;
      totalSteps?: number;
      /** Time since the work started (first "working" status of this sequence). */
      elapsedMs: number;
    }
  | { type: "error"; message: string };

/** Display -> relay */
export type ClientMessage =
  | { type: "hello"; token: string; device?: DeviceInfo }
  | { type: "device"; device: DeviceInfo }
  | { type: "ack"; requestId: string; ok: boolean; detail?: string };

/** WebSocket close codes used by the relay. */
export const CloseCode = {
  Replaced: 4000,
  BadMessage: 4400,
  Unauthorized: 4401,
} as const;

export function parseClientMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const msg = data as Record<string, unknown>;
  if (msg.type === "hello" && typeof msg.token === "string") {
    return { type: "hello", token: msg.token, device: parseDevice(msg.device) };
  }
  if (msg.type === "device") {
    const device = parseDevice(msg.device);
    return device ? { type: "device", device } : null;
  }
  if (msg.type === "ack" && typeof msg.requestId === "string" && typeof msg.ok === "boolean") {
    return {
      type: "ack",
      requestId: msg.requestId,
      ok: msg.ok,
      detail: typeof msg.detail === "string" ? msg.detail.slice(0, 1000) : undefined,
    };
  }
  return null;
}

function parseDevice(value: unknown): DeviceInfo | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const d = value as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 100000 ? v : null);
  const w = num(d.viewportWidth), h = num(d.viewportHeight), dpr = num(d.devicePixelRatio);
  if (w === null || h === null || dpr === null) return undefined;
  return {
    viewportWidth: Math.round(w),
    viewportHeight: Math.round(h),
    devicePixelRatio: dpr,
    touch: d.touch === true,
    client: typeof d.client === "string" ? d.client.slice(0, 100) : undefined,
  };
}
