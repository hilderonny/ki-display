// Documentation consistency checks: facts that live in code or in one doc must match everywhere they are repeated.
// See CLAUDE.md "Documentation consistency".
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const hasDocs = existsSync(join(ROOT, "docs")) && existsSync(join(ROOT, "README.md"));

function markdownFiles(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const rel = join(dir, name);
    if (statSync(join(ROOT, rel)).isDirectory()) return markdownFiles(rel);
    return name.endsWith(".md") ? [rel] : [];
  });
}

/** Rows of the first markdown table after `heading` (or in the whole text): cells per row, header/separator removed. */
function tableRows(text: string, heading?: string): string[][] {
  const start = heading ? text.indexOf(heading) : 0;
  if (start < 0) throw new Error(`heading not found: ${heading}`);
  const lines = text.slice(start).split("\n");
  const first = lines.findIndex((l) => l.startsWith("|"));
  const rows: string[][] = [];
  for (const line of lines.slice(first)) {
    if (!line.startsWith("|")) break;
    rows.push(line.split("|").slice(1, -1).map((c) => c.trim()));
  }
  return rows.slice(2);
}

describe.skipIf(!hasDocs)("documentation consistency", () => {
  const tools = [...read("relay/src/mcp.ts").matchAll(/registerTool\(\s*"([a-z_]+)"/g)].map((m) => m[1]);

  it("finds the MCP tools in the code", () => {
    expect(tools.length).toBeGreaterThan(0);
  });

  it.each(["README.md", "CLAUDE.md", "docs/concept.md", "docs/setup-connector.md"])("%s names every MCP tool", (file) => {
    const text = read(file);
    expect(tools.filter((t) => !text.includes(`\`${t}\``) && !text.includes(t))).toEqual([]);
  });

  it("decision index lists every decision with its status", () => {
    const files = readdirSync(join(ROOT, "docs/decisions")).filter((f) => /^\d{4}-.*\.md$/.test(f));
    const rows = tableRows(read("docs/decisions/README.md"));
    const indexed = new Map(rows.map((r) => [r[0].match(/\(([^)]+)\)/)?.[1], r[2]]));
    for (const file of files) {
      expect(indexed.has(file), `${file} missing in docs/decisions/README.md`).toBe(true);
      const status = read(`docs/decisions/${file}`).match(/\*\*Status:\*\*\s*([a-z]+)/)?.[1];
      expect(indexed.get(file)?.split(/[ ,]/)[0], `status of ${file}`).toBe(status);
    }
    expect(rows.length).toBe(files.length);
  });

  it("relative links in markdown files resolve", () => {
    const broken: string[] = [];
    for (const file of ["README.md", "CLAUDE.md", ...markdownFiles("docs")]) {
      for (const [, target] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
        if (/^(https?:|mailto:|#)/.test(target)) continue;
        if (!existsSync(join(ROOT, dirname(file), target.split("#")[0]))) broken.push(`${file} → ${target}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("README status table mirrors the roadmap (same steps, same done state)", () => {
    const roadmap = tableRows(read("docs/roadmap.md")).map((r) => [r[0], r[r.length - 1].startsWith("done")] as const);
    const readme = tableRows(read("README.md"), "## Stand").map((r) => [r[0], r[r.length - 1].startsWith("✅")] as const);
    expect(readme).toEqual(roadmap.filter(([step]) => step !== "0"));
  });

  it("CLAUDE.md directory structure covers top-level directories and relay sources", () => {
    const text = read("CLAUDE.md");
    const dirs = readdirSync(ROOT).filter((n) => !n.startsWith(".") && statSync(join(ROOT, n)).isDirectory());
    const sources = readdirSync(join(ROOT, "relay/src"));
    const relayDirs = readdirSync(join(ROOT, "relay")).filter((n) => !n.startsWith(".") && n !== "node_modules" && n !== "dist" && statSync(join(ROOT, "relay", n)).isDirectory());
    const missing = [...dirs.map((d) => `${d}/`), ...relayDirs.map((d) => `${d}/`), ...sources].filter((n) => !text.includes(n));
    expect(missing).toEqual([]);
  });
});
