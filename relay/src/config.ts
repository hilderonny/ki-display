import { DEFAULT_CLIENT_DIR } from "./client.js";

export const DEFAULT_CONTENT_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' https:",
  "style-src 'unsafe-inline' https:",
  "img-src data: blob: https:",
  "font-src data: https:",
  "media-src data: blob: https:",
  "connect-src https:",
  "worker-src blob:",
  "form-action 'none'",
  "base-uri 'none'",
  // Opaque origin even when the content URL is opened top-level.
  "sandbox allow-scripts",
].join("; ");

/** Default content CSP plus frame-ancestors restricted to the relay's own origin (the display client). */
export function defaultContentCsp(publicBaseUrl: string): string {
  return `${DEFAULT_CONTENT_CSP}; frame-ancestors ${new URL(publicBaseUrl).origin}`;
}

export interface Config {
  host: string;
  port: number;
  publicBaseUrl: string;
  dbPath: string;
  ackTimeoutMs: number;
  historyLimit: number;
  maxHtmlBytes: number;
  helloTimeoutMs: number;
  pingIntervalMs: number;
  /** Explicit CSP override for /c/<id>; empty = default with frame-ancestors of publicBaseUrl. */
  contentCsp: string;
  /** Directory with the display client files. */
  clientDir: string;
  /** Bounds of the "no response from Claude" timeout of show_status (2 x expected duration, clamped). */
  statusTimeoutMinMs: number;
  statusTimeoutMaxMs: number;
}

function int(env: NodeJS.ProcessEnv, key: string, fallback: number): number {
  const raw = env[key];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`Invalid integer for ${key}: ${raw}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, overrides: Partial<Config> = {}): Config {
  const port = int(env, "PORT", 8787);
  const config: Config = {
    host: env.HOST || "127.0.0.1",
    port,
    publicBaseUrl: (env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/+$/, ""),
    dbPath: env.DB_PATH || "./data/relay.db",
    ackTimeoutMs: int(env, "ACK_TIMEOUT_MS", 15000),
    historyLimit: int(env, "HISTORY_LIMIT", 100),
    maxHtmlBytes: int(env, "MAX_HTML_BYTES", 2_000_000),
    helloTimeoutMs: int(env, "HELLO_TIMEOUT_MS", 5000),
    pingIntervalMs: int(env, "PING_INTERVAL_MS", 30000),
    contentCsp: env.CONTENT_CSP || "",
    clientDir: env.CLIENT_DIR || DEFAULT_CLIENT_DIR,
    statusTimeoutMinMs: int(env, "STATUS_TIMEOUT_MIN_MS", 180_000),
    statusTimeoutMaxMs: int(env, "STATUS_TIMEOUT_MAX_MS", 900_000),
    ...overrides,
  };
  if (!/^https?:\/\//.test(config.publicBaseUrl)) throw new Error("PUBLIC_BASE_URL must start with http:// or https://");
  return config;
}
