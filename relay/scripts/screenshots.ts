// Generates the README screenshots in docs/images/ from the real relay and display client.
// Run: npm run screenshots (needs Playwright with Chromium). Re-run whenever the display client UI changes.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generateToken } from "../src/tokens.js";
import { callJson, mcpClient, startRelay } from "../test/helpers.js";

type Playwright = typeof import("playwright");
const playwright = createRequire(import.meta.url)("playwright") as Playwright;
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../docs/images");

const FONT = "font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

/** Kitchen TV, 3 m: test overview with large type. */
const TESTS_HTML = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>
body{margin:0;height:100vh;background:#0f172a;color:#e2e8f0;${FONT};display:flex;flex-direction:column;justify-content:center;padding:64px 80px;box-sizing:border-box}
h1{font-size:64px;margin:0 0 8px}.sub{font-size:30px;color:#94a3b8;margin-bottom:48px}
.row{display:flex;gap:40px;margin-bottom:48px}.card{flex:1;background:#1e293b;border-radius:28px;padding:36px 44px}
.n{font-size:120px;font-weight:700;line-height:1}.l{font-size:32px;color:#94a3b8;margin-top:8px}
.ok{color:#4ade80}.fail{color:#f87171}.skip{color:#fbbf24}
.list{background:#1e293b;border-radius:28px;padding:28px 44px;font-size:34px}
.list div{padding:14px 0;border-bottom:1px solid #334155}.list div:last-child{border:0}
</style></head><body>
<h1>Testlauf <span class="ok">✔ grün</span></h1><div class="sub">relay · Branch main · vor 2 Minuten</div>
<div class="row"><div class="card"><div class="n ok">27</div><div class="l">bestanden</div></div>
<div class="card"><div class="n fail">0</div><div class="l">fehlgeschlagen</div></div>
<div class="card"><div class="n skip">0</div><div class="l">übersprungen</div></div>
<div class="card"><div class="n">4,2 s</div><div class="l">Laufzeit</div></div></div>
<div class="list"><div>✔ MCP: show_html, show_url, show_status, power</div><div>✔ Display-Client in Chromium: Reconnect und Wiederherstellung</div><div>✔ Deployment-Prüfungen gegen lokales Relay</div></div>
</body></html>`;

/** Office monitor, browser window: architecture diagram as inline SVG. */
const box = (x: number, y: number, w: number, title: string, sub: string, color: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="120" rx="18" fill="${color}"/>` +
  `<text x="${x + w / 2}" y="${y + 52}" font-size="30" font-weight="700" text-anchor="middle" fill="#fff">${title}</text>` +
  `<text x="${x + w / 2}" y="${y + 92}" font-size="22" text-anchor="middle" fill="#e0e7ff">${sub}</text>`;
const arrow = (x1: number, y1: number, x2: number, y2: number, label: string) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#475569" stroke-width="4" marker-end="url(#a)"/>` +
  `<text x="${(x1 + x2) / 2 + 14}" y="${(y1 + y2) / 2 + 8}" font-size="22" fill="#475569">${label}</text>`;
const DIAGRAM_HTML = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>
body{margin:0;height:100vh;background:#f8fafc;${FONT};display:flex;flex-direction:column;align-items:center;justify-content:center}
h1{font-size:44px;color:#0f172a;margin:0 0 24px}</style></head><body><h1>Architektur KI-Display</h1>
<svg viewBox="0 0 1100 640" width="1100" height="640" font-family="system-ui, sans-serif">
<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#475569"/></marker></defs>
${box(350, 10, 400, "Claude", "Chat · Claude Code im Web", "#7c3aed")}
${arrow(550, 130, 550, 250, "MCP über HTTPS")}
${box(300, 255, 500, "Relay (VPS)", "speichert Inhalte · CSP · WebSocket-Hub", "#2563eb")}
${arrow(450, 375, 190, 500, "")}${arrow(550, 375, 550, 500, "WebSocket")}${arrow(650, 375, 910, 500, "")}
${box(40, 505, 300, "Küche", "Raspberry Pi · TV", "#0d9488")}
${box(400, 505, 300, "Arbeitszimmer", "Browserfenster", "#0d9488")}
${box(760, 505, 300, "Wohnzimmer", "Tablet", "#0d9488")}
</svg></body></html>`;

/** Tablet, touch: issue summary. */
const ISSUES_HTML = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>
body{margin:0;height:100vh;background:#fff7ed;color:#1c1917;${FONT};display:flex;flex-direction:column;justify-content:center;padding:40px 48px;box-sizing:border-box}
h1{font-size:40px;margin:0 0 28px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.c{background:#fff;border-radius:20px;padding:24px 28px;box-shadow:0 2px 10px #0001}
.t{font-size:24px;font-weight:700;margin-bottom:10px}.d{font-size:19px;color:#57534e;line-height:1.4}
.tag{display:inline-block;font-size:15px;padding:4px 12px;border-radius:99px;margin-top:14px;background:#fed7aa;color:#9a3412}
.tag.b{background:#bfdbfe;color:#1e3a8a}.tag.g{background:#bbf7d0;color:#14532d}
</style></head><body><h1>Offene Punkte · ki-display</h1><div class="grid">
<div class="c"><div class="t">Raspberry Pi als Kiosk</div><div class="d">cage + Chromium, Autostart, HDMI-CEC zum Ein- und Ausschalten.</div><span class="tag">Roadmap 4</span></div>
<div class="c"><div class="t">Displays per Code koppeln</div><div class="d">Neues Gerät zeigt einen Code, Claude koppelt es mit <i>add_display</i>.</div><span class="tag b">Roadmap 5b</span></div>
<div class="c"><div class="t">Ende-zu-Ende-Test</div><div class="d">„Zeig das Ergebnis in der Küche“ bis zum Bildschirm und zurück.</div><span class="tag g">Roadmap 6</span></div>
<div class="c"><div class="t">Sprachassistent</div><div class="d">Eigenes Aktivierungswort, wählbares Sprachmodell, Antwort auf Wunsch am Display.</div><span class="tag">Roadmap 7</span></div>
</div></body></html>`;

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const relay = await startRelay({ ackTimeoutMs: 10000, pingIntervalMs: 5000 });
  const extra = [
    { name: "buero", label: "Arbeitszimmer", w: 1440, h: 900, input: "none" as const },
    { name: "tablet", label: "Wohnzimmer-Tablet", w: 1180, h: 820, input: "touch" as const },
  ];
  const tokens: Record<string, string> = { kueche: relay.displayToken };
  for (const d of extra) {
    relay.store.addDisplay(d.name, d.label, { widthPx: d.w, heightPx: d.h, viewingDistanceM: 1, input: d.input });
    tokens[d.name] = generateToken("display");
    relay.store.addToken("display", d.name, d.name, tokens[d.name]);
  }
  const browser = await playwright.chromium.launch();
  const client = await mcpClient(relay.baseUrl, relay.callerToken);
  const open = async (name: string, width: number, height: number) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(`${relay.baseUrl}/display/?slot=${name}#token=${tokens[name]}`);
    await page.waitForFunction(() => document.querySelector("#state")?.textContent === "Verbunden – bereit");
    return page;
  };
  const shot = async (page: import("playwright").Page, file: string) => {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(OUT, file) });
    console.log("geschrieben:", file);
  };
  const show = async (display: string, html: string) => {
    const r = await callJson(client, "show_html", { display, html });
    if (r.data.status !== "shown") throw new Error(`${display}: ${JSON.stringify(r.data)}`);
  };

  try {
    const kueche = await open("kueche", 1920, 1080);
    await shot(kueche, "idle.png");
    await callJson(client, "show_status", { display: "kueche", text: "Führe die Tests im Repository aus …", step: 2, totalSteps: 3, expectedSeconds: 90 });
    await kueche.waitForTimeout(4000);
    await shot(kueche, "waiting.png");
    await show("kueche", TESTS_HTML);
    await shot(kueche, "tests-kitchen.png");

    const buero = await open("buero", 1440, 900);
    await show("buero", DIAGRAM_HTML);
    await shot(buero, "diagram-browser.png");

    const tablet = await open("tablet", 1180, 820);
    await show("tablet", ISSUES_HTML);
    await shot(tablet, "issues-tablet.png");
  } finally {
    await client.close();
    await browser.close();
    await relay.close();
  }
}

await main();
