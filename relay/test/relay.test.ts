import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defaultContentCsp } from "../src/config.js";
import { runDeploymentChecks } from "../src/verify/checks.js";
import { callJson, FakeDisplay, mcpClient, startRelay, type TestRelay } from "./helpers.js";

let relay: TestRelay;
const displays: FakeDisplay[] = [];

function display(auth: { header?: string; hello?: string }): FakeDisplay {
  const d = new FakeDisplay(relay.baseUrl, auth);
  displays.push(d);
  return d;
}

beforeEach(async () => {
  relay = await startRelay();
});

afterEach(async () => {
  displays.splice(0).forEach((d) => d.close());
  await relay.close();
});

const HTML = '<!DOCTYPE html><html lang="de"><body><h1>Hallo Küche</h1></body></html>';

describe("HTTP basics", () => {
  it("serves health", async () => {
    const res = await fetch(relay.baseUrl + "/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ok" });
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("rejects MCP calls without, with wrong or with display token", async () => {
    for (const auth of [undefined, "Bearer nope", `Bearer ${relay.displayToken}`]) {
      const res = await fetch(relay.baseUrl + "/mcp", {
        method: "POST",
        headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) },
        body: "{}",
      });
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toMatch(/^Bearer/);
    }
  });

  it("answers GET /mcp with 405 for authenticated callers", async () => {
    const res = await fetch(relay.baseUrl + "/mcp", { headers: { authorization: `Bearer ${relay.callerToken}` } });
    expect(res.status).toBe(405);
  });
});

describe("display client files", () => {
  it("serves the client page with build id and client CSP", async () => {
    const redirect = await fetch(relay.baseUrl + "/display", { redirect: "manual" });
    expect(redirect.status).toBe(301);
    const res = await fetch(relay.baseUrl + "/display/");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<meta name="client-build" content="[0-9a-f]{12}">/);
    expect(html).not.toContain("__CLIENT_BUILD__");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    for (const file of ["app.js", "connection.js", "view.js", "sw.js", "style.css", "manifest.webmanifest", "icon.svg"]) {
      expect((await fetch(`${relay.baseUrl}/display/${file}`)).status, file).toBe(200);
    }
    expect((await fetch(relay.baseUrl + "/display/package.json")).status).toBe(404);
    expect((await fetch(relay.baseUrl + "/display/..%2Fpackage.json")).status).toBe(404);
  });
});

describe("display WebSocket", () => {
  it("sends client build and ping interval in welcome; reports device info", async () => {
    const d = display({});
    await d.until(() => d.socket.readyState === d.socket.OPEN);
    d.socket.send(JSON.stringify({ type: "hello", token: relay.displayToken, device: { viewportWidth: 1280, viewportHeight: 800, devicePixelRatio: 2, touch: true, client: "test" } }));
    const welcome = await d.welcome();
    expect(welcome).toMatchObject({ clientBuild: expect.stringMatching(/^[0-9a-f]{12}$/), pingIntervalMs: expect.any(Number) });
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    let list = await callJson(client, "list_displays", {});
    expect(list.data.displays[0].device).toEqual({ viewportWidth: 1280, viewportHeight: 800, devicePixelRatio: 2, touch: true, client: "test" });
    d.socket.send(JSON.stringify({ type: "device", device: { viewportWidth: 800, viewportHeight: 1280, devicePixelRatio: 2, touch: true } }));
    await new Promise((r) => setTimeout(r, 100));
    list = await callJson(client, "list_displays", {});
    expect(list.data.displays[0].device).toMatchObject({ viewportWidth: 800, viewportHeight: 1280 });
  });

  it("authenticates via hello message", async () => {
    const d = display({ hello: relay.displayToken });
    expect(await d.welcome()).toMatchObject({ display: "kueche", label: "Küche" });
  });

  it("authenticates via Authorization header", async () => {
    const d = display({ header: relay.displayToken });
    expect(await d.welcome()).toMatchObject({ display: "kueche" });
  });

  it("rejects wrong token, caller token and missing hello", async () => {
    const wrong = display({ hello: "kdd_wrong" });
    const caller = display({ header: relay.callerToken });
    const silent = display({});
    expect(await wrong.closed()).toBe(4401);
    expect(await caller.closed()).toBe(4401);
    expect(await silent.closed()).toBe(4401);
  });

  it("replaces an older connection of the same display", async () => {
    const first = display({ hello: relay.displayToken });
    await first.welcome();
    const second = display({ hello: relay.displayToken });
    await second.welcome();
    expect(await first.closed()).toBe(4000);
  });
});

describe("MCP tools", () => {
  it("lists real displays for callers and only the probe for verifiers", async () => {
    const caller = await mcpClient(relay.baseUrl, relay.callerToken);
    const { data } = await callJson(caller, "list_displays", {});
    expect(data.displays.map((d: { name: string }) => d.name)).toEqual(["kueche"]);
    expect(data.displays[0]).toMatchObject({ online: false, profile: { widthPx: 1920, input: "none" }, current: null });

    const verifier = await mcpClient(relay.baseUrl, relay.verifierToken);
    const v = await callJson(verifier, "list_displays", {});
    expect(v.data.displays.map((d: { name: string }) => d.name)).toEqual(["_verify"]);

    const denied = await callJson(caller, "show_html", { display: "_verify", html: HTML });
    expect(denied.isError).toBe(true);
    const denied2 = await callJson(verifier, "show_html", { display: "kueche", html: HTML });
    expect(denied2.isError).toBe(true);
  });

  it("show_html: stores, pushes URL, returns ack; content served with CSP", async () => {
    const d = display({ hello: relay.displayToken });
    await d.welcome();
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const { isError, data } = await callJson(client, "show_html", { display: "kueche", html: HTML, title: "Test" });
    expect(isError).toBe(false);
    expect(data).toMatchObject({ status: "shown", display: "kueche" });

    const show = d.messages.find((m) => m.type === "show");
    expect(show).toMatchObject({ contentId: data.contentId, url: `${relay.baseUrl}/c/${data.contentId}`, title: "Test" });
    expect(JSON.stringify(show)).not.toContain("Hallo");

    const res = await fetch(data.url);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toBe(defaultContentCsp(relay.baseUrl));
    expect(res.headers.get("content-security-policy")).toContain(`frame-ancestors ${relay.baseUrl}`);
    expect(res.headers.get("content-type")).toMatch(/^text\/html/);
    expect(await res.text()).toBe(HTML);

    const list = await callJson(client, "list_displays", {});
    expect(list.data.displays[0]).toMatchObject({ online: true, current: { contentId: data.contentId, status: "shown" } });
  });

  it("show_html: reports display error, timeout and offline", async () => {
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const offline = await callJson(client, "show_html", { display: "kueche", html: HTML });
    expect(offline).toMatchObject({ isError: true, data: { status: "offline" } });

    const d = display({ hello: relay.displayToken });
    await d.welcome();
    await d.until(() => d.messages.some((m) => m.type === "show")); // restored offline content
    d.mode = "error";
    const failed = await callJson(client, "show_html", { display: "kueche", html: HTML });
    expect(failed).toMatchObject({ isError: true, data: { status: "error", detail: "load failed" } });

    d.mode = "ignore";
    const timedOut = await callJson(client, "show_html", { display: "kueche", html: HTML });
    expect(timedOut).toMatchObject({ isError: true, data: { status: "timeout" } });
  });

  it("restores the latest content after reconnect", async () => {
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const first = display({ hello: relay.displayToken });
    await first.welcome();
    const { data } = await callJson(client, "show_html", { display: "kueche", html: HTML });
    first.close();
    await first.closed();

    const second = display({ hello: relay.displayToken });
    const show = await second.until(() => second.messages.find((m) => m.type === "show"));
    expect(show).toMatchObject({ contentId: data.contentId });
  });

  it("show_url validates and pushes external URLs directly", async () => {
    const d = display({ hello: relay.displayToken });
    await d.welcome();
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const bad = await callJson(client, "show_url", { display: "kueche", url: "javascript:alert(1)" });
    expect(bad.isError).toBe(true);
    const ok = await callJson(client, "show_url", { display: "kueche", url: "https://example.org/x" });
    expect(ok.data).toMatchObject({ status: "shown", url: "https://example.org/x" });
    const res = await fetch(`${relay.baseUrl}/c/${ok.data.contentId}`);
    expect(res.status).toBe(404);
  });

  it("power forwards the command and returns the ack", async () => {
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const offline = await callJson(client, "power", { display: "kueche", state: "off" });
    expect(offline).toMatchObject({ isError: true, data: { status: "offline" } });
    const d = display({ hello: relay.displayToken });
    await d.welcome();
    const ok = await callJson(client, "power", { display: "kueche", state: "off" });
    expect(ok).toMatchObject({ isError: false, data: { status: "done", state: "off" } });
    expect(d.messages.find((m) => m.type === "power")).toMatchObject({ state: "off" });
  });

  it("rejects oversized HTML and unknown displays", async () => {
    await relay.close();
    relay = await startRelay({ maxHtmlBytes: 100 });
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const big = await callJson(client, "show_html", { display: "kueche", html: "x".repeat(200) });
    expect(big).toMatchObject({ isError: true, data: { error: expect.stringContaining("exceeds") } });
    const unknown = await callJson(client, "show_html", { display: "bad", html: HTML });
    expect(unknown).toMatchObject({ isError: true, data: { error: "Unknown display: bad" } });
  });
});

describe("waiting and error screen (show_status)", () => {
  it("shows a waiting screen, keeps start time across updates and clears it with new content", async () => {
    const d = display({ hello: relay.displayToken });
    await d.welcome();
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const first = await callJson(client, "show_status", { display: "kueche", text: "Schritt eins", step: 1, totalSteps: 2, expectedSeconds: 30 });
    expect(first).toMatchObject({ isError: false, data: { state: "working", delivery: "shown", timeoutAt: expect.any(String) } });
    await new Promise((r) => setTimeout(r, 50));
    await callJson(client, "show_status", { display: "kueche", text: "Schritt zwei", step: 2, totalSteps: 2 });
    const statuses = d.messages.filter((m) => m.type === "status");
    expect(statuses).toHaveLength(2);
    expect(statuses[1]).toMatchObject({ state: "working", text: "Schritt zwei", step: 2, totalSteps: 2 });
    expect((statuses[1] as { elapsedMs: number }).elapsedMs).toBeGreaterThanOrEqual(40);

    let list = await callJson(client, "list_displays", {});
    expect(list.data.displays[0].status).toMatchObject({ state: "working", text: "Schritt zwei" });
    await callJson(client, "show_html", { display: "kueche", html: HTML });
    list = await callJson(client, "list_displays", {});
    expect(list.data.displays[0].status).toBeNull();
  });

  it("switches to 'no response' error after the timeout and restores it on reconnect", async () => {
    await relay.close();
    relay = await startRelay({ statusTimeoutMinMs: 300, statusTimeoutMaxMs: 300 });
    const d = display({ hello: relay.displayToken });
    await d.welcome();
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    await callJson(client, "show_html", { display: "kueche", html: HTML });
    await callJson(client, "show_status", { display: "kueche", text: "Arbeite", expectedSeconds: 5 });
    const error = await d.until(() => d.messages.find((m) => m.type === "status" && m.state === "error"));
    expect(error).toMatchObject({ text: expect.stringContaining("Keine Rückmeldung von Claude seit 1 Minute") });

    d.close();
    await d.closed();
    const again = display({ hello: relay.displayToken });
    const restored = await again.until(() => again.messages.find((m) => m.type !== "welcome"));
    expect(restored).toMatchObject({ type: "status", state: "error" }); // not the old content
  });

  it("shows explicit errors from Claude and rejected content", async () => {
    await relay.close();
    relay = await startRelay({ maxHtmlBytes: 100 });
    const d = display({ hello: relay.displayToken });
    await d.welcome();
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    await callJson(client, "show_status", { display: "kueche", state: "error", text: "Daten nicht abrufbar" });
    expect(d.messages.find((m) => m.type === "status")).toMatchObject({ state: "error", text: "Daten nicht abrufbar" });

    await callJson(client, "show_html", { display: "kueche", html: "x".repeat(200) });
    const rejected = await d.until(() => d.messages.filter((m) => m.type === "status")[1]);
    expect(rejected).toMatchObject({ state: "error", text: expect.stringContaining("abgelehnt") });
  });

  it("remembers display-side load errors for reconnects", async () => {
    const d = display({ hello: relay.displayToken });
    await d.welcome();
    d.mode = "error";
    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    await callJson(client, "show_html", { display: "kueche", html: HTML });
    d.close();
    await d.closed();
    const again = display({ hello: relay.displayToken });
    const restored = await again.until(() => again.messages.find((m) => m.type !== "welcome"));
    expect(restored).toMatchObject({ type: "status", state: "error", text: expect.stringContaining("load failed") });
  });
});

describe("store", () => {
  it("prunes history beyond the limit", () => {
    for (let i = 0; i < 5; i++) {
      relay.store.addContent({ id: `id${i}`.padEnd(22, "x"), display: "kueche", kind: "html", html: `<p>${i}</p>` }, 3);
    }
    const history = relay.store.history("kueche", 10);
    expect(history.map((c) => c.html)).toEqual(["<p>4</p>", "<p>3</p>", "<p>2</p>"]);
  });
});

describe("deployment checks against local relay", () => {
  it("all checks pass, also on a repeated run with restored content", async () => {
    await runDeploymentChecks({ baseUrl: relay.baseUrl, token: relay.verifierToken, timeoutMs: 3000 });
    const results = await runDeploymentChecks({ baseUrl: relay.baseUrl, token: relay.verifierToken, timeoutMs: 3000 });
    const failed = results.filter((r) => r.status === "fail");
    expect(failed).toEqual([]);
    expect(results.filter((r) => r.status === "pass").length).toBe(15);
    expect(results.find((r) => r.name === "HSTS header")?.status).toBe("skip");
  });
});
