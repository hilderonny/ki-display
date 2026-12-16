// Admin CLI: manage displays and tokens. Tokens are printed once and stored hashed.
import { parseArgs } from "node:util";
import { loadConfig } from "./config.js";
import type { DisplayProfile, InputMode } from "./protocol.js";
import { Store } from "./store.js";
import { DISPLAY_NAME_PATTERN, generateToken, PROBE_DISPLAY_NAME } from "./tokens.js";

const USAGE = `Verwendung: ki-display-admin <Befehl>

Displays:
  display add <name> --label <Text> --width <px> --height <px> --distance <m> --input <none|touch|remote> [--notes <Text>]
  display update <name> [--label ...] [--width ...] [--height ...] [--distance ...] [--input ...] [--notes ...]
  display list
  display remove <name>
  display token <name>          neues Display-Token erzeugen (altes wird ungültig)

Aufrufer (Claude-Connector, Tests):
  caller add <name>             Aufrufer-Token erzeugen
  caller list
  caller remove <name>

Prüfzugang (Deployment-Tests, nur Test-Display "${PROBE_DISPLAY_NAME}"):
  verifier add                  Prüf-Token erzeugen (ersetzt ein vorhandenes)
  verifier remove
`;

const INPUTS: InputMode[] = ["none", "touch", "remote"];

function fail(message: string): never {
  console.error(`Fehler: ${message}`);
  process.exit(1);
}

function num(value: string | undefined, field: string): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) fail(`--${field} muss eine positive Zahl sein`);
  return n;
}

function printToken(token: string): void {
  console.log("\nToken (wird nur jetzt angezeigt, sicher aufbewahren):\n");
  console.log(`  ${token}\n`);
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    label: { type: "string" },
    width: { type: "string" },
    height: { type: "string" },
    distance: { type: "string" },
    input: { type: "string" },
    notes: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});

const [group, action, name] = positionals;
if (values.help || !group) {
  console.log(USAGE);
  process.exit(0);
}

const config = loadConfig();
const store = new Store(config.dbPath);

/** Prints the ready-to-open client URL; the slot keeps several displays apart in one browser. */
function printDisplayUrl(name: string, token: string): void {
  console.log("Adresse zum Öffnen im Browser des Displays (enthält das Token, nicht weitergeben):\n");
  console.log(`  ${config.publicBaseUrl}/display/?slot=${name}#token=${token}\n`);
}

function profileFrom(base?: DisplayProfile): DisplayProfile {
  const input = values.input ?? base?.input;
  if (!input || !INPUTS.includes(input as InputMode)) fail(`--input muss eines von ${INPUTS.join(", ")} sein`);
  const profile = {
    widthPx: num(values.width, "width") ?? base?.widthPx,
    heightPx: num(values.height, "height") ?? base?.heightPx,
    viewingDistanceM: num(values.distance, "distance") ?? base?.viewingDistanceM,
    input: input as InputMode,
    notes: values.notes ?? base?.notes,
  };
  if (!profile.widthPx || !profile.heightPx || !profile.viewingDistanceM) fail("--width, --height und --distance sind erforderlich");
  return profile as DisplayProfile;
}

function requireName(): string {
  if (!name) fail("Name fehlt");
  return name;
}

switch (`${group} ${action ?? ""}`.trim()) {
  case "display add": {
    const n = requireName();
    if (!DISPLAY_NAME_PATTERN.test(n)) fail("Name: nur a-z, 0-9 und -, max. 32 Zeichen");
    if (store.getDisplay(n)) fail(`Display "${n}" existiert bereits`);
    if (!values.label) fail("--label fehlt");
    const token = generateToken("display");
    store.db.transaction(() => {
      store.addDisplay(n, values.label!, profileFrom());
      store.addToken("display", n, n, token);
    })();
    console.log(`Display "${n}" angelegt.\n`);
    printDisplayUrl(n, token);
    break;
  }
  case "display update": {
    const n = requireName();
    const d = store.getDisplay(n);
    if (!d || d.probe) fail(`Display "${n}" nicht gefunden`);
    store.updateDisplay(n, values.label ?? d.label, profileFrom(d.profile));
    console.log(`Display "${n}" aktualisiert.`);
    break;
  }
  case "display list": {
    const rows = store.listDisplays().filter((d) => !d.probe);
    if (rows.length === 0) console.log("Keine Displays.");
    for (const d of rows) {
      const p = d.profile;
      console.log(`${d.name}\t${d.label}\t${p.widthPx}x${p.heightPx}\t${p.viewingDistanceM} m\t${p.input}${p.notes ? `\t${p.notes}` : ""}`);
    }
    break;
  }
  case "display remove": {
    const n = requireName();
    if (n.startsWith("_") || !store.removeDisplay(n)) fail(`Display "${n}" nicht gefunden`);
    console.log(`Display "${n}" gelöscht (inkl. Token und Verlauf).`);
    break;
  }
  case "display token": {
    const n = requireName();
    const d = store.getDisplay(n);
    if (!d || d.probe) fail(`Display "${n}" nicht gefunden`);
    const token = generateToken("display");
    store.db.transaction(() => {
      store.removeTokens("display", n);
      store.addToken("display", n, n, token);
    })();
    console.log(`Neues Token für "${n}". Das alte ist ungültig.\n`);
    printDisplayUrl(n, token);
    break;
  }
  case "caller add": {
    const n = requireName();
    if (!DISPLAY_NAME_PATTERN.test(n)) fail("Name: nur a-z, 0-9 und -, max. 32 Zeichen");
    if (store.listTokens("caller").some((t) => t.name === n)) fail(`Aufrufer "${n}" existiert bereits`);
    const token = generateToken("caller");
    store.addToken("caller", n, null, token);
    console.log(`Aufrufer "${n}" angelegt.`);
    printToken(token);
    console.log("Für einen Connector in claude.ai (Anmeldung „API key“):\n");
    console.log(`  URL:    ${config.publicBaseUrl}/mcp`);
    console.log("  Header: Authorization");
    console.log(`  Wert:   Bearer ${token}\n`);
    break;
  }
  case "caller list": {
    const rows = store.listTokens("caller");
    if (rows.length === 0) console.log("Keine Aufrufer.");
    for (const t of rows) {
      const used = t.lastUsedAt ? new Date(t.lastUsedAt).toISOString() : "nie";
      console.log(`${t.name}\tangelegt ${new Date(t.createdAt).toISOString()}\tzuletzt benutzt ${used}`);
    }
    break;
  }
  case "caller remove": {
    const n = requireName();
    if (store.removeTokens("caller", n) === 0) fail(`Aufrufer "${n}" nicht gefunden`);
    console.log(`Aufrufer "${n}" gelöscht.`);
    break;
  }
  case "verifier add": {
    const token = generateToken("verifier");
    store.db.transaction(() => {
      if (!store.getDisplay(PROBE_DISPLAY_NAME)) {
        store.addDisplay(PROBE_DISPLAY_NAME, "Prüf-Display", { widthPx: 1920, heightPx: 1080, viewingDistanceM: 3, input: "none" }, true);
      }
      store.removeTokens("verifier", "verify");
      store.addToken("verifier", "verify", PROBE_DISPLAY_NAME, token);
    })();
    console.log("Prüfzugang angelegt.");
    printToken(token);
    break;
  }
  case "verifier remove": {
    store.removeDisplay(PROBE_DISPLAY_NAME);
    console.log("Prüfzugang gelöscht.");
    break;
  }
  default:
    console.log(USAGE);
    process.exit(1);
}
store.close();
