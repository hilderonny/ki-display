// Deployment checks: run against a local relay (tests) or production (npm run verify:deployment).
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { randomBytes } from "node:crypto";
import { WebSocket } from "ws";
import type { ServerMessage } from "../protocol.js";
import { PROBE_DISPLAY_NAME } from "../tokens.js";

export type CheckStatus = "pass" | "fail" | "skip";

export interface CheckResult {
  name: string;
  status: CheckStatus;
  detail?: string;
}

export interface VerifyOptions {
  /** Base URL for public and negative checks, e.g. https://display.example.org */
  baseUrl: string;
  /** Base URL for authenticated checks (defaults to baseUrl). */
  authBaseUrl?: string;
  /**
   * Verifier token. If omitted while authBaseUrl is set, the token is assumed to be
   * injected by an egress proxy and a placeholder is sent.
   */
  token?: string;
  timeoutMs?: number;
}

const PLACEHOLDER_TOKEN = "injected-by-proxy";

class CheckFailure extends Error {}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new CheckFailure(message);
}

function wsUrl(base: string): string {
  return base.replace(/^http/, "ws") + "/ws";
}

/** Opens a WebSocket and collects messages until closed. */
class ProbeSocket {
  readonly messages: ServerMessage[] = [];
  closeCode: number | null = null;
  private waiters: (() => void)[] = [];
  readonly socket: WebSocket;

  constructor(url: string, headers: Record<string, string> = {}) {
    this.socket = new WebSocket(url, { headers });
    this.socket.on("message", (data) => {
      try {
        this.messages.push(JSON.parse(data.toString()));
      } catch {
        // ignore malformed frames
      }
      this.notify();
    });
    this.socket.on("close", (code) => {
      this.closeCode = code;
      this.notify();
    });
    this.socket.on("error", () => this.notify());
  }

  private notify(): void {
    const w = this.waiters;
    this.waiters = [];
    w.forEach((f) => f());
  }

  async waitFor<T>(pick: () => T | undefined | null | false, timeoutMs: number, what: string): Promise<T> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const value = pick();
      if (value) return value;
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new CheckFailure(`timeout waiting for ${what}`);
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, remaining);
        this.waiters.push(() => {
          clearTimeout(t);
          resolve();
        });
      });
    }
  }

  waitForMessage<T extends ServerMessage["type"]>(type: T, timeoutMs: number, after = 0): Promise<Extract<ServerMessage, { type: T }>> {
    return this.waitFor(
      () => this.messages.slice(after).find((m) => m.type === type) as Extract<ServerMessage, { type: T }> | undefined,
      timeoutMs,
      `"${type}" message`,
    );
  }

  waitForClose(timeoutMs: number): Promise<number> {
    return this.waitFor(() => this.closeCode ?? undefined, timeoutMs, "close");
  }

  send(msg: object): void {
    this.socket.send(JSON.stringify(msg));
  }

  close(): void {
    this.socket.close();
  }
}

export async function runDeploymentChecks(opts: VerifyOptions): Promise<CheckResult[]> {
  const base = opts.baseUrl.replace(/\/+$/, "");
  const authBase = (opts.authBaseUrl ?? base).replace(/\/+$/, "");
  const timeout = opts.timeoutMs ?? 10000;
  const token = opts.token ?? (opts.authBaseUrl ? PLACEHOLDER_TOKEN : undefined);
  const results: CheckResult[] = [];

  const check = async (name: string, fn: () => Promise<string | void>, skip?: string) => {
    if (skip) {
      results.push({ name, status: "skip", detail: skip });
      return;
    }
    try {
      const detail = await fn();
      results.push({ name, status: "pass", detail: detail || undefined });
    } catch (err) {
      results.push({ name, status: "fail", detail: err instanceof Error ? err.message : String(err) });
    }
  };
  const get = (path: string, init?: RequestInit) => fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(timeout), ...init });

  // --- public / negative checks ---

  await check("health endpoint", async () => {
    const res = await get("/health");
    assert(res.status === 200, `status ${res.status}`);
    const body = (await res.json()) as { status?: string; version?: string };
    assert(body.status === "ok", `unexpected body ${JSON.stringify(body)}`);
    return `version ${body.version}`;
  });

  await check("security headers", async () => {
    const res = await get("/health");
    assert(res.headers.get("x-content-type-options") === "nosniff", "X-Content-Type-Options missing");
    assert(res.headers.get("referrer-policy") === "no-referrer", "Referrer-Policy missing");
    assert(res.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"), "API CSP missing");
  });

  await check(
    "HSTS header",
    async () => {
      const res = await get("/health");
      const hsts = res.headers.get("strict-transport-security");
      assert(hsts && /max-age=\d{7,}/.test(hsts), `Strict-Transport-Security missing or short: ${hsts}`);
    },
    base.startsWith("https://") ? undefined : "not https",
  );

  await check("MCP rejects missing token", async () => {
    const res = await get("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert(res.status === 401, `status ${res.status}`);
    assert(/^Bearer/i.test(res.headers.get("www-authenticate") ?? ""), "WWW-Authenticate missing");
  });

  await check("MCP rejects wrong token", async () => {
    const res = await get("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer kdc_${randomBytes(32).toString("base64url")}` },
      body: "{}",
    });
    assert(res.status === 401, `status ${res.status}`);
  });

  await check("WebSocket rejects wrong token (hello)", async () => {
    const ws = new ProbeSocket(wsUrl(base));
    await ws.waitFor(() => ws.socket.readyState === WebSocket.OPEN || ws.closeCode !== null, timeout, "open");
    ws.send({ type: "hello", token: "kdd_wrong" });
    const code = await ws.waitForClose(timeout);
    assert(code === 4401, `close code ${code}`);
  });

  await check("WebSocket rejects wrong token (header)", async () => {
    const ws = new ProbeSocket(wsUrl(base), { authorization: "Bearer kdd_wrong" });
    const code = await ws.waitForClose(timeout);
    assert(code === 4401, `close code ${code}`);
  });

  await check("unknown content returns 404", async () => {
    const a = await get("/c/AAAAAAAAAAAAAAAAAAAAAA");
    const b = await get("/c/..%2Fetc");
    assert(a.status === 404 && b.status === 404, `status ${a.status}/${b.status}`);
  });

  let clientBuild: string | undefined;
  await check("display client served", async () => {
    const res = await get("/display/");
    assert(res.status === 200, `status ${res.status}`);
    const csp = res.headers.get("content-security-policy") ?? "";
    assert(csp.includes("script-src 'self'") && csp.includes("frame-ancestors 'none'"), `client CSP: ${csp}`);
    const build = /<meta name="client-build" content="([0-9a-f]{12})">/.exec(await res.text());
    assert(build, "client build id missing");
    clientBuild = build[1];
    for (const file of ["app.js", "connection.js", "view.js", "sw.js"]) {
      const r = await get(`/display/${file}`);
      assert(r.status === 200 && r.headers.get("content-type")?.startsWith("text/javascript"), `${file}: ${r.status}`);
    }
    return `build ${clientBuild}`;
  });

  // --- authenticated end-to-end checks (verifier token, probe display) ---

  const noToken = token ? undefined : "no verifier token";
  const authHeaders: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
  let client: Client | undefined;
  let probe: ProbeSocket | undefined;

  try {
    await check(
      "MCP list_displays",
      async () => {
        client = new Client({ name: "ki-display-verify", version: "1" });
        await client.connect(new StreamableHTTPClientTransport(new URL(authBase + "/mcp"), { requestInit: { headers: authHeaders } }));
        const tools = (await client.listTools()).tools.map((t) => t.name).sort();
        assert(JSON.stringify(tools) === JSON.stringify(["list_displays", "power", "show_html", "show_status", "show_url"]), `tools ${tools}`);
        const res = await client.callTool({ name: "list_displays", arguments: {} });
        const text = (res.content as { type: string; text: string }[])[0]?.text ?? "";
        const names = (JSON.parse(text).displays as { name: string }[]).map((d) => d.name);
        assert(names.length === 1 && names[0] === PROBE_DISPLAY_NAME, `visible displays: ${names}`);
      },
      noToken,
    );

    await check(
      "probe display connects",
      async () => {
        probe = new ProbeSocket(wsUrl(authBase), authHeaders);
        const welcome = await probe.waitForMessage("welcome", timeout);
        assert(welcome.display === PROBE_DISPLAY_NAME, `welcome for ${welcome.display}`);
        if (clientBuild) assert(welcome.clientBuild === clientBuild, `client build ${welcome.clientBuild} != page ${clientBuild}`);
      },
      noToken ?? (client ? undefined : "MCP failed"),
    );

    // Answers every command; the latest content restored on connect is acked too.
    const autoAck = (p: ProbeSocket) =>
      p.socket.on("message", (data) => {
        const msg = JSON.parse(data.toString()) as ServerMessage;
        if (msg.type === "show" || msg.type === "power" || msg.type === "status") p.send({ type: "ack", requestId: msg.requestId, ok: true });
      });
    if (probe) autoAck(probe);

    await check(
      "show_status round trip",
      async () => {
        const before = probe!.messages.length;
        const res = await client!.callTool({ name: "show_status", arguments: { display: PROBE_DISPLAY_NAME, text: "Prüfung läuft", expectedSeconds: 10 } });
        const result = JSON.parse((res.content as { text: string }[])[0].text);
        assert(result.delivery === "shown" && result.timeoutAt, `delivery ${result.delivery}`);
        const status = await probe!.waitForMessage("status", timeout, before);
        assert(status.state === "working" && status.text === "Prüfung läuft", `status ${JSON.stringify(status)}`);
      },
      probe ? undefined : "probe not connected",
    );

    let contentUrl: string | undefined;
    const marker = randomBytes(8).toString("hex");
    await check(
      "show_html round trip",
      async () => {
        const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Prüfung</title></head><body><h1>Prüfung ${marker}</h1></body></html>`;
        const res = await client!.callTool({ name: "show_html", arguments: { display: PROBE_DISPLAY_NAME, html, title: "Prüfung" } });
        const result = JSON.parse((res.content as { text: string }[])[0].text);
        assert(result.status === "shown", `status ${result.status} ${result.detail ?? ""}`);
        // Match by content id: the probe may also receive the restored content of a previous run.
        const show = await probe!.waitFor(
          () => probe!.messages.find((m): m is Extract<ServerMessage, { type: "show" }> => m.type === "show" && m.contentId === result.contentId),
          timeout,
          "show message for new content",
        );
        contentUrl = show.url;
      },
      probe ? undefined : "probe not connected",
    );

    await check(
      "content served with CSP",
      async () => {
        const res = await fetch(contentUrl!, { signal: AbortSignal.timeout(timeout) });
        assert(res.status === 200, `status ${res.status}`);
        assert(res.headers.get("content-type")?.startsWith("text/html"), "content type");
        const csp = res.headers.get("content-security-policy") ?? "";
        assert(csp.includes("sandbox allow-scripts") && !csp.includes("allow-same-origin"), `CSP: ${csp}`);
        assert(csp.includes(`frame-ancestors ${new URL(contentUrl!).origin}`), `frame-ancestors missing: ${csp}`);
        assert(res.headers.get("x-content-type-options") === "nosniff", "nosniff missing");
        assert((await res.text()).includes(marker), "body mismatch");
      },
      contentUrl ? undefined : "no content url",
    );

    await check(
      "power round trip",
      async () => {
        const res = await client!.callTool({ name: "power", arguments: { display: PROBE_DISPLAY_NAME, state: "on" } });
        const result = JSON.parse((res.content as { text: string }[])[0].text);
        assert(result.status === "done", `status ${result.status}`);
      },
      probe ? undefined : "probe not connected",
    );

    await check(
      "latest content restored on reconnect",
      async () => {
        const expected = contentUrl!.split("/").pop();
        probe!.close();
        await probe!.waitForClose(timeout);
        probe = new ProbeSocket(wsUrl(authBase), authHeaders);
        autoAck(probe);
        const show = await probe.waitForMessage("show", timeout);
        assert(show.contentId === expected, `restored ${show.contentId}, expected ${expected}`);
      },
      contentUrl ? undefined : "no content",
    );
  } finally {
    probe?.close();
    await client?.close().catch(() => {});
  }

  return results;
}

export function formatResults(results: CheckResult[]): string {
  const icon: Record<CheckStatus, string> = { pass: "PASS", fail: "FAIL", skip: "SKIP" };
  const lines = results.map((r) => `${icon[r.status]}  ${r.name}${r.detail ? ` – ${r.detail}` : ""}`);
  const count = (s: CheckStatus) => results.filter((r) => r.status === s).length;
  lines.push("", `${count("pass")} passed, ${count("skip")} skipped, ${count("fail")} failed (of ${results.length}).`);
  return lines.join("\n");
}
