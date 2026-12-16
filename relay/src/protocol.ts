// WebSocket protocol between relay and display clients (JSON text frames).

export type PowerState = "on" | "off";

export type InputMode = "none" | "touch" | "remote";

export interface DisplayProfile {
  widthPx: number;
  heightPx: number;
  /** Typical viewing distance in meters; drives font and element size. */
  viewingDistanceM: number;
  input: InputMode;
  notes?: string;
}

/** Relay -> display */
export type ServerMessage =
  | { type: "welcome"; display: string; label: string; profile: DisplayProfile }
  | { type: "show"; requestId: string; contentId: string; url: string; title?: string }
  | { type: "power"; requestId: string; state: PowerState }
  | { type: "error"; message: string };

/** Display -> relay */
export type ClientMessage =
  | { type: "hello"; token: string; client?: string }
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
    return { type: "hello", token: msg.token, client: typeof msg.client === "string" ? msg.client : undefined };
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
