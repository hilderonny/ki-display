import { randomUUID } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import type { WebSocket } from "ws";
import type { Config } from "./config.js";
import { CloseCode, parseClientMessage, type DeviceInfo, type ServerMessage } from "./protocol.js";
import type { Store, TokenPrincipal } from "./store.js";

export type DeliveryResult =
  | { outcome: "acked"; ok: boolean; detail?: string }
  | { outcome: "offline" }
  | { outcome: "timeout" }
  | { outcome: "disconnected" };

type CommandMessage =
  | Omit<Extract<ServerMessage, { type: "show" }>, "requestId">
  | Omit<Extract<ServerMessage, { type: "power" }>, "requestId">
  | Omit<Extract<ServerMessage, { type: "status" }>, "requestId">;

interface Pending {
  resolve: (r: DeliveryResult) => void;
  timer: NodeJS.Timeout;
}

interface Connection {
  display: string;
  socket: WebSocket;
  pending: Map<string, Pending>;
  alive: boolean;
  connectedAt: number;
  device: DeviceInfo | null;
}

export interface HubLogger {
  info(obj: object, msg?: string): void;
  warn(obj: object, msg?: string): void;
}

export function bearerToken(headers: IncomingHttpHeaders): string | null {
  const value = headers.authorization;
  if (!value) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(value);
  return match ? match[1] : null;
}

/** Keeps one WebSocket per display, routes commands and waits for acks. */
export class DisplayHub {
  private readonly connections = new Map<string, Connection>();
  private readonly pingTimer: NodeJS.Timeout;
  /** Called after a display authenticated; used to restore the latest content. */
  onConnect: (display: string) => void = () => {};

  constructor(
    private readonly store: Store,
    private readonly config: Config,
    private readonly log: HubLogger,
    private readonly clientBuild: string,
  ) {
    this.pingTimer = setInterval(() => this.heartbeat(), config.pingIntervalMs);
    this.pingTimer.unref();
  }

  isOnline(display: string): boolean {
    return this.connections.has(display);
  }

  connectedSince(display: string): number | null {
    return this.connections.get(display)?.connectedAt ?? null;
  }

  device(display: string): DeviceInfo | null {
    return this.connections.get(display)?.device ?? null;
  }

  /** Handles a new WebSocket; authenticates via Authorization header or a hello message. */
  attach(socket: WebSocket, headers: IncomingHttpHeaders): void {
    let authenticated = false;
    const fail = (code: number, reason: string) => {
      this.sendRaw(socket, { type: "error", message: reason });
      socket.close(code, reason);
    };
    const authenticate = (token: string | null, device?: DeviceInfo): boolean => {
      const principal = token ? this.store.resolveToken(token) : null;
      if (!principal || (principal.kind !== "display" && principal.kind !== "verifier") || !principal.display) {
        fail(CloseCode.Unauthorized, "unauthorized");
        return false;
      }
      authenticated = true;
      clearTimeout(helloTimer);
      this.register(socket, principal, device ?? null);
      return true;
    };

    const helloTimer = setTimeout(() => {
      if (!authenticated) fail(CloseCode.Unauthorized, "hello timeout");
    }, this.config.helloTimeoutMs);
    socket.on("close", () => clearTimeout(helloTimer));

    socket.on("message", (data, isBinary) => {
      const msg = isBinary ? null : parseClientMessage(data.toString());
      if (!msg) {
        fail(CloseCode.BadMessage, "bad message");
        return;
      }
      if (!authenticated) {
        if (msg.type !== "hello") fail(CloseCode.Unauthorized, "hello expected");
        else authenticate(msg.token, msg.device);
        return;
      }
      if (msg.type === "ack") this.handleAck(socket, msg.requestId, msg.ok, msg.detail);
      else if (msg.type === "device") this.handleDevice(socket, msg.device);
    });

    const headerToken = bearerToken(headers);
    if (headers.authorization !== undefined) authenticate(headerToken);
  }

  private register(socket: WebSocket, principal: TokenPrincipal, device: DeviceInfo | null): void {
    const name = principal.display!;
    const display = this.store.getDisplay(name);
    if (!display) {
      socket.close(CloseCode.Unauthorized, "unknown display");
      return;
    }
    const previous = this.connections.get(name);
    if (previous) {
      this.log.info({ display: name }, "display connection replaced");
      this.drop(previous);
      previous.socket.close(CloseCode.Replaced, "replaced");
    }
    const conn: Connection = { display: name, socket, pending: new Map(), alive: true, connectedAt: Date.now(), device };
    this.connections.set(name, conn);
    socket.on("pong", () => (conn.alive = true));
    socket.on("close", () => {
      if (this.connections.get(name) === conn) {
        this.connections.delete(name);
        this.log.info({ display: name }, "display disconnected");
      }
      this.drop(conn);
    });
    this.log.info({ display: name }, "display connected");
    this.sendRaw(socket, {
      type: "welcome",
      display: name,
      label: display.label,
      profile: display.profile,
      clientBuild: this.clientBuild,
      pingIntervalMs: this.config.pingIntervalMs,
    });
    this.onConnect(name);
  }

  /** Resolves all pending commands of a connection as disconnected. */
  private drop(conn: Connection): void {
    for (const [id, p] of conn.pending) {
      clearTimeout(p.timer);
      p.resolve({ outcome: "disconnected" });
      conn.pending.delete(id);
    }
  }

  private handleDevice(socket: WebSocket, device: DeviceInfo): void {
    for (const conn of this.connections.values()) if (conn.socket === socket) conn.device = device;
  }

  private handleAck(socket: WebSocket, requestId: string, ok: boolean, detail?: string): void {
    for (const conn of this.connections.values()) {
      if (conn.socket !== socket) continue;
      const p = conn.pending.get(requestId);
      if (!p) return;
      clearTimeout(p.timer);
      conn.pending.delete(requestId);
      p.resolve({ outcome: "acked", ok, detail });
    }
  }

  /** Sends a command and waits for the display's ack. */
  send(display: string, command: CommandMessage): Promise<DeliveryResult> {
    const conn = this.connections.get(display);
    if (!conn) return Promise.resolve({ outcome: "offline" });
    const requestId = randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        conn.pending.delete(requestId);
        resolve({ outcome: "timeout" });
      }, this.config.ackTimeoutMs);
      conn.pending.set(requestId, { resolve, timer });
      this.sendRaw(conn.socket, { ...command, requestId } as ServerMessage);
    });
  }

  private sendRaw(socket: WebSocket, msg: ServerMessage): void {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(msg));
  }

  private heartbeat(): void {
    for (const conn of this.connections.values()) {
      if (!conn.alive) {
        this.log.warn({ display: conn.display }, "display heartbeat lost");
        conn.socket.terminate();
        continue;
      }
      conn.alive = false;
      conn.socket.ping();
      // Application-level ping: browsers cannot observe WebSocket ping frames.
      this.sendRaw(conn.socket, { type: "ping" });
    }
  }

  close(): void {
    clearInterval(this.pingTimer);
    for (const conn of this.connections.values()) {
      this.drop(conn);
      conn.socket.close(1001, "server shutdown");
    }
    this.connections.clear();
  }
}
