// End-to-end test of the display client in a real Chromium (skipped where Playwright is unavailable, e.g. on the VPS).
import { createRequire } from "node:module";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { callJson, mcpClient, startRelay, type TestRelay } from "./helpers.js";

type Playwright = typeof import("playwright");
let playwright: Playwright | null = null;
try {
  playwright = createRequire(import.meta.url)("playwright") as Playwright;
} catch {
  playwright = null;
}

const HTML = '<!DOCTYPE html><html lang="de"><body><h1 id="h">Hallo aus dem Test</h1><script>document.getElementById("h").dataset.ran="ja"</script></body></html>';

describe.skipIf(!playwright)("display client in Chromium", () => {
  let relay: TestRelay;
  let browser: import("playwright").Browser;

  beforeAll(async () => {
    relay = await startRelay({ ackTimeoutMs: 8000, pingIntervalMs: 1000 });
    browser = await playwright!.chromium.launch();
  });

  afterAll(async () => {
    await browser?.close();
    await relay?.close();
  });

  it("connects, shows sandboxed content, acks, reconnects and restores", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const consoleErrors: string[] = [];
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    await page.goto(`${relay.baseUrl}/display/#token=${relay.displayToken}`);

    await expect.poll(() => page.textContent("#state")).toBe("Verbunden – bereit");
    expect(await page.textContent("#label")).toBe("Küche");
    expect(page.url()).not.toContain("token"); // token removed from the address

    const client = await mcpClient(relay.baseUrl, relay.callerToken);
    const list = await callJson(client, "list_displays", {});
    expect(list.data.displays[0]).toMatchObject({ online: true, device: { viewportWidth: 1280, viewportHeight: 720, touch: false } });

    const shown = await callJson(client, "show_html", { display: "kueche", html: HTML });
    expect(shown).toMatchObject({ isError: false, data: { status: "shown" } });

    const iframe = page.locator("#frames iframe");
    await expect.poll(() => iframe.count()).toBe(1);
    expect(await iframe.getAttribute("sandbox")).toBe("allow-scripts");
    expect(await page.isHidden("#idle")).toBe(true);
    const frame = page.frameLocator("#frames iframe");
    await expect.poll(() => frame.locator("#h").getAttribute("data-ran")).toBe("ja"); // scripts run
    // Opaque origin: the content cannot reach the client page.
    const origin = await (await iframe.elementHandle())!.contentFrame().then((f) => f!.evaluate(() => origin));
    expect(origin).toBe("null");

    const power = await callJson(client, "power", { display: "kueche", state: "off" });
    expect(power).toMatchObject({ isError: true, data: { status: "error", detail: expect.stringContaining("nicht verfügbar") } });

    const missing = await relay.app.service.showUrl({ kind: "caller", name: "t", display: null }, "kueche", `${relay.baseUrl}/c/AAAAAAAAAAAAAAAAAAAAAA`);
    // Same-origin URLs are checked before loading: missing content is reported as error.
    expect(missing).toMatchObject({ status: "error", detail: "Inhalt nicht verfügbar (HTTP 404)" });

    // Drop the connection server-side: the client reconnects and gets the latest content again.
    const ids = shown.data.contentId as string;
    await relay.app.service.showHtml({ kind: "caller", name: "t", display: null }, "kueche", HTML);
    for (const ws of relay.app.fastify.websocketServer.clients) ws.terminate();
    await expect.poll(() => page.textContent("#badge"), { timeout: 5000 }).toContain("Keine Verbindung");
    await expect.poll(() => page.textContent("#state"), { timeout: 10000 }).toBe("Verbunden – bereit");
    const latest = relay.store.latestContent("kueche")!;
    expect(latest.id).not.toBe(ids);
    await expect.poll(() => relay.store.getContent(latest.id)!.status, { timeout: 10000 }).toBe("shown");
    expect(await page.isHidden("#badge")).toBe(true);

    expect(consoleErrors.filter((e) => !e.includes("404"))).toEqual([]); // 404 from the missing-content check above
    await page.close();
  });

  it("shows waiting screen with steps, replaces it with content, and shows errors", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(`${relay.baseUrl}/display/?slot=status#token=${relay.displayToken}`);
    await expect.poll(() => page.textContent("#state")).toBe("Verbunden – bereit");
    const client = await mcpClient(relay.baseUrl, relay.callerToken);

    await callJson(client, "show_status", { display: "kueche", text: "Sammle Daten …", step: 1, totalSteps: 4 });
    await expect.poll(() => page.isVisible("#overlay")).toBe(true);
    expect(await page.textContent("#overlay-title")).toBe("Claude arbeitet …");
    expect(await page.textContent("#overlay-text")).toBe("Sammle Daten …");
    expect(await page.textContent("#overlay-meta")).toMatch(/^Schritt 1 von 4 · seit 0:0\d min$/);
    expect(await page.getAttribute("#overlay-bar", "style")).toContain("25%");

    await callJson(client, "show_html", { display: "kueche", html: HTML });
    await expect.poll(() => page.isHidden("#overlay")).toBe(true);

    await callJson(client, "show_status", { display: "kueche", state: "error", text: "Repository nicht gefunden" });
    await expect.poll(() => page.textContent("#overlay-title")).toBe("Es ist ein Problem aufgetreten");
    expect(await page.textContent("#overlay-text")).toBe("Repository nicht gefunden");

    // Load failure on the display itself: error screen instead of the previous content
    const failed = await relay.app.service.showUrl({ kind: "caller", name: "t", display: null }, "kueche", `${relay.baseUrl}/c/AAAAAAAAAAAAAAAAAAAAAA`);
    expect(failed.status).toBe("error");
    await expect.poll(() => page.textContent("#overlay-text")).toContain("konnte nicht angezeigt werden");
    await page.close();
  });

  it("shows the disconnect badge immediately when the browser goes offline", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${relay.baseUrl}/display/?slot=netz#token=${relay.displayToken}`);
    await expect.poll(() => page.textContent("#state")).toBe("Verbunden – bereit");
    await context.setOffline(true);
    await expect.poll(() => page.isVisible("#badge"), { timeout: 2000 }).toBe(true);
    await context.setOffline(false);
    await expect.poll(() => page.textContent("#state"), { timeout: 10000 }).toBe("Verbunden – bereit");
    expect(await page.isVisible("#badge")).toBe(false);
    await context.close();
  });

  it("shows the setup screen without token and an error for an invalid token", async () => {
    const page = await browser.newPage();
    await page.goto(`${relay.baseUrl}/display/?slot=leer`);
    expect(await page.isVisible("#setup")).toBe(true);

    await page.goto(`${relay.baseUrl}/display/?slot=falsch#token=kdd_falsch`);
    await expect.poll(() => page.textContent("#state")).toContain("Token ungültig");
    await page.close();
  });

  it("serves the cached client when the relay is unreachable", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${relay.baseUrl}/display/?slot=offline#token=${relay.displayToken}`);
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 10000 }).toBe(true);
    await context.setOffline(true);
    await page.reload();
    expect(await page.textContent("#label")).toBeTruthy();
    await expect.poll(() => page.textContent("#state"), { timeout: 10000 }).toContain("Keine Verbindung");
    await context.close();
  });
});
