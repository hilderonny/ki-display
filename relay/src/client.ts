// Serves the display client (static files from ../display-client) under /display/.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FILES: Record<string, string> = {
  "index.html": "text/html; charset=utf-8",
  "app.js": "text/javascript; charset=utf-8",
  "connection.js": "text/javascript; charset=utf-8",
  "view.js": "text/javascript; charset=utf-8",
  "sw.js": "text/javascript; charset=utf-8",
  "style.css": "text/css; charset=utf-8",
  "manifest.webmanifest": "application/manifest+json; charset=utf-8",
  "icon.svg": "image/svg+xml",
};

/** Placeholder replaced with the build id in served files. */
const BUILD_PLACEHOLDER = "__CLIENT_BUILD__";

export const DEFAULT_CLIENT_DIR = fileURLToPath(new URL("../../display-client/", import.meta.url));

export interface ClientFile {
  body: Buffer;
  contentType: string;
}

export class ClientFiles {
  readonly build: string;
  private readonly files = new Map<string, ClientFile>();

  constructor(dir: string) {
    const hash = createHash("sha256");
    const raw = new Map<string, Buffer>();
    for (const name of Object.keys(FILES)) {
      const path = dir + (dir.endsWith("/") ? "" : "/") + name;
      if (!existsSync(path)) continue;
      const body = readFileSync(path);
      raw.set(name, body);
      hash.update(name).update(body);
    }
    this.build = raw.size > 0 ? hash.digest("hex").slice(0, 12) : "none";
    for (const [name, body] of raw) {
      const text = body.toString("utf8");
      const served = text.includes(BUILD_PLACEHOLDER) ? Buffer.from(text.replaceAll(BUILD_PLACEHOLDER, this.build)) : body;
      this.files.set(name, { body: served, contentType: FILES[name] });
    }
  }

  get(name: string): ClientFile | null {
    return this.files.get(name) ?? null;
  }
}

/** CSP of the client page itself. */
export function clientCsp(publicBaseUrl: string): string {
  const wsOrigin = new URL(publicBaseUrl).origin.replace(/^http/, "ws");
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self' ${wsOrigin}`,
    // Own content (/c/<id>) and external pages for show_url
    "frame-src 'self' https: http:",
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}
