// Meta checks: keep the instructions for Claude small, consistent and free of dead references.
// Rules: docs/meta/authoring.md. Limits and required files: docs/meta/limits.json.
// Project consistency checks (second part): docs/meta/consistency.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules', 'dist', 'images']);

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const words = (text) => text.split(/\s+/).filter(Boolean).length;

/** All files of the repository as relative paths with forward slashes. */
function allFiles(dir = '') {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    return entry.isDirectory() ? allFiles(path) : [path];
  });
}

/** Files matching a pattern in which `*` stands for one path segment (or part of it). */
function match(pattern, files) {
  const source = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*');
  const regex = new RegExp(`^${source}$`);
  return files.filter((file) => regex.test(file));
}

const limits = JSON.parse(read('docs/meta/limits.json'));
const files = allFiles();

test('required files exist', () => {
  const missing = limits.required.filter((path) => !existsSync(join(ROOT, path)));
  assert.deepEqual(missing, []);
});

test('files stay within their word limits (never raise a limit to pass, see authoring.md)', () => {
  const tooLong = [];
  for (const [pattern, limit] of Object.entries(limits.words)) {
    for (const file of match(pattern, files)) {
      const count = words(read(file));
      if (count > limit) tooLong.push(`${file}: ${count} words, limit ${limit}`);
    }
  }
  assert.deepEqual(tooLong, []);
});

test('paths and skills named in CLAUDE.md exist', () => {
  const tokens = [...read('CLAUDE.md').matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
  const missing = [];
  for (const token of tokens) {
    if (/[\s<>*…]/.test(token)) continue; // commands and placeholders
    if (/^\/[a-z-]+$/.test(token)) {
      if (!existsSync(join(ROOT, '.claude/skills', token.slice(1), 'SKILL.md'))) missing.push(token);
    } else if (token.includes('/') || /\.(md|json|mjs)$/.test(token)) {
      if (!existsSync(join(ROOT, token))) missing.push(token);
    }
  }
  assert.deepEqual(missing, []);
});

test('CLAUDE.md carries no status', () => {
  assert.doesNotMatch(read('CLAUDE.md'), /✔|\(planned\)|## Status/i);
});

const decisionFiles = match('docs/decisions/*.md', files).filter((f) => /\/\d{4}-[a-z0-9-]+\.md$/.test(f));

test('decision files are numbered 0001, 0002, … without gaps or duplicates', () => {
  const numbers = decisionFiles.map((f) => Number(f.match(/(\d{4})-/)[1])).sort((a, b) => a - b);
  assert.deepEqual(
    numbers,
    numbers.map((_, index) => index + 1),
  );
});

test('decision files have status, date and all sections', () => {
  const problems = [];
  for (const file of decisionFiles) {
    const text = read(file);
    if (!/^- \*\*Status:\*\* (accepted|assumption|superseded by \d{4})/m.test(text)) problems.push(`${file}: status`);
    if (!/^- \*\*Date:\*\* \d{4}-\d{2}-\d{2}/m.test(text)) problems.push(`${file}: date`);
    for (const heading of ['## Context', '## Decision', '## Rationale', '## Alternatives']) {
      if (!text.includes(heading)) problems.push(`${file}: missing "${heading}"`);
    }
  }
  assert.deepEqual(problems, []);
});

test('decision index lists every decision once with its current status', () => {
  const index = read('docs/decisions/README.md');
  const rows = [...index.matchAll(/^\| *\[\d{4}\]\(([^)]+)\) *\|[^|]*\| *([^|]+?) *\|/gm)];
  assert.deepEqual(
    rows.map((m) => `docs/decisions/${m[1]}`).sort(),
    [...decisionFiles].sort(),
  );
  for (const [, link, status] of rows) {
    const actual = read(`docs/decisions/${link}`).match(/^- \*\*Status:\*\* ([^\n(]+)/m)?.[1].trim();
    assert.ok(actual?.startsWith(status.split(',')[0].trim()), `${link}: index "${status}", file "${actual}"`);
  }
});

test('every milestone appears once in the status table and its plan exists', () => {
  const rows = [...read('docs/status.md').matchAll(/^\| *(M\d+[a-z]?) *\|[^|]*\| *([^| ]*) *\|/gm)];
  const ids = rows.map((m) => m[1]);
  assert.deepEqual(ids, [...new Set(ids)], 'duplicate milestone in docs/status.md');
  const missing = rows
    .map((m) => m[2].replaceAll('`', ''))
    .filter((plan) => plan.startsWith('plans/') && !existsSync(join(ROOT, plan)));
  assert.deepEqual(missing, []);
});

test('plans follow the template', () => {
  const headings = ['## 0. Read first', '## 1. Decisions', '## 3. Steps', '## 6. Acceptance'];
  const problems = [];
  for (const file of match('plans/M*.md', files)) {
    const text = read(file);
    for (const heading of headings) {
      if (!text.includes(heading)) problems.push(`${file}: missing "${heading}"`);
    }
  }
  assert.deepEqual(problems, []);
});

test('skills have a name matching their folder and a description', () => {
  const problems = [];
  for (const file of match('.claude/skills/*/SKILL.md', files)) {
    const folder = file.split('/')[2];
    const head = read(file).match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    if (!new RegExp(`^name: ${folder}$`, 'm').test(head)) problems.push(`${file}: name`);
    if (!/^description: \S/m.test(head)) problems.push(`${file}: description`);
  }
  assert.deepEqual(problems, []);
});

test('.claude/settings.json is valid JSON', () => {
  assert.doesNotThrow(() => JSON.parse(read('.claude/settings.json')));
});

test('CLAUDE.md has no unfilled placeholders', () => {
  const text = read('CLAUDE.md').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, ''); // code and examples
  assert.doesNotMatch(text, /<[^>\n]+>/);
});

// ---- Project consistency (docs/meta/consistency.md) ----

const tools = [...read('relay/src/mcp.ts').matchAll(/registerTool\(\s*"([a-z_]+)"/g)].map((m) => m[1]);

/** Cells of the table rows after `heading` (header and separator removed). */
function tableRows(text, heading) {
  const lines = text.slice(text.indexOf(heading)).split('\n');
  const first = lines.findIndex((l) => l.startsWith('|'));
  const end = lines.findIndex((l, i) => i > first && !l.startsWith('|'));
  return lines.slice(first + 2, end).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
}

test('MCP tools are named wherever they are listed', () => {
  assert.ok(tools.length > 0, 'no tools found in relay/src/mcp.ts');
  const missing = [];
  for (const file of ['README.md', 'CLAUDE.md', 'docs/architecture/protocol.md', 'docs/setup-connector.md']) {
    for (const tool of tools) if (!read(file).includes(tool)) missing.push(`${file}: ${tool}`);
  }
  assert.deepEqual(missing, []);
});

test('README status table mirrors docs/status.md', () => {
  const status = tableRows(read('docs/status.md'), '## Milestones')
    .filter((r) => r[0] !== 'M0')
    .map((r) => [r[0], r[3] === 'done']);
  const readme = tableRows(read('README.md'), '## Stand').map((r) => [r[0], r[r.length - 1].startsWith('✅')]);
  assert.deepEqual(readme, status);
});

test('relative links in markdown resolve', () => {
  const broken = [];
  for (const file of files.filter((f) => f.endsWith('.md'))) {
    for (const [, target] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      if (!existsSync(join(ROOT, dirname(file), target.split('#')[0]))) broken.push(`${file} → ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('architecture overview lists every relay source file', () => {
  const text = read('docs/architecture/overview.md');
  const missing = readdirSync(join(ROOT, 'relay/src')).filter((name) => !text.includes(name));
  assert.deepEqual(missing, []);
});

test('architecture index lists every topic file', () => {
  const index = read('docs/architecture/README.md');
  const missing = match('docs/architecture/*.md', files)
    .map((f) => f.split('/').pop())
    .filter((name) => name !== 'README.md' && !index.includes(`\`${name}\``));
  assert.deepEqual(missing, []);
});
