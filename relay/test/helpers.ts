import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import { loadConfig, type Config } from "../src/config.js";
import type { ServerMessage } from "../src/protocol.js";
import { buildApp, type App } from "../src/server.js";
import { Store } from "../src/store.js";
import { generateToken, PROBE_DISPLAY_NAME } from "../src/tokens.js";

export interface TestRelay {
  app: App;
  store: Store;
  baseUrl: string;
  callerToken: string;
  displayToken: string;
  verifierToken: string;
  close(): Promise<void>;
}

export async function startRelay(overrides: Partial<Config> = {}): Promise<TestRelay> {
  const store = new Store(":memory:");
  const config0 = loadConfig({}, { port: 0, dbPath: ":memory:", ackTimeoutMs: 1500, helloTimeoutMs: 500, ...overrides });
  // Public base URL is known only after listen; patch it in afterwards.
  const config = { ...config0 };
  const app = await buildApp(config, store);
  await app.fastify.listen({ host: "127.0.0.1", port: 0 });
  const { port } = app.fastify.server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  config.publicBaseUrl = baseUrl;

  const profile = { widthPx: 1920, heightPx: 1080, viewingDistanceM: 3, input: "none" as const };
  store.addDisplay("kueche", "Küche", profile);
  const displayToken = generateToken("display");
  store.addToken("display", "kueche", "kueche", displayToken);
  const callerToken = generateToken("caller");
  store.addToken("caller", "test", null, callerToken);
  store.addDisplay(PROBE_DISPLAY_NAME, "Prüf-Display", profile, true);
  const verifierToken = generateToken("verifier");
  store.addToken("verifier", "verify", PROBE_DISPLAY_NAME, verifierToken);

  return {
    app,
    store,
    baseUrl,
    callerToken,
    displayToken,
    verifierToken,
    async close() {
      await app.fastify.close();
      store.close();
    },
  };
}

export async function mcpClient(baseUrl: string, token: string): Promise<Client> {
  const client = new Client({ name: "test", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(baseUrl + "/mcp"), { requestInit: { headers: { authorization: `Bearer ${token}` } } }),
  );
  return client;
}

export async function callJson(client: Client, name: string, args: Record<string, unknown>): Promise<{ isError: boolean; data: any }> {
  const res = await client.callTool({ name, arguments: args });
  return { isError: Boolean(res.isError), data: JSON.parse((res.content as { text: string }[])[0].text) };
}

/** Simulated display client. */
export class FakeDisplay {
  readonly messages: ServerMessage[] = [];
  closeCode: number | null = null;
  readonly socket: WebSocket;
  /** How to answer commands: "ok", "error" or "ignore". */
  mode: "ok" | "error" | "ignore" = "ok";

  constructor(baseUrl: string, auth: { header?: string; hello?: string }) {
    this.socket = new WebSocket(baseUrl.replace(/^http/, "ws") + "/ws", {
      headers: auth.header ? { authorization: `Bearer ${auth.header}` } : {},
    });
    this.socket.on("open", () => {
      if (auth.hello) this.socket.send(JSON.stringify({ type: "hello", token: auth.hello }));
    });
    this.socket.on("message", (data) => {
      const msg = JSON.parse(data.toString()) as ServerMessage;
      this.messages.push(msg);
      if ((msg.type === "show" || msg.type === "power" || msg.type === "status") && this.mode !== "ignore") {
        this.socket.send(JSON.stringify({ type: "ack", requestId: msg.requestId, ok: this.mode === "ok", detail: this.mode === "error" ? "load failed" : undefined }));
      }
    });
    this.socket.on("close", (code) => (this.closeCode = code));
  }

  async until<T>(fn: () => T | undefined | null | false, timeoutMs = 3000): Promise<T> {
    const end = Date.now() + timeoutMs;
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() > end) throw new Error("timeout");
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  welcome() {
    return this.until(() => this.messages.find((m) => m.type === "welcome"));
  }

  closed() {
    return this.until(() => this.closeCode);
  }

  close() {
    this.socket.close();
  }
}
