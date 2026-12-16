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
  contentCsp: string;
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
    contentCsp: env.CONTENT_CSP || DEFAULT_CONTENT_CSP,
    ...overrides,
  };
  if (!/^https?:\/\//.test(config.publicBaseUrl)) throw new Error("PUBLIC_BASE_URL must start with http:// or https://");
  return config;
}
