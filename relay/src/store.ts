import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { DisplayProfile } from "./protocol.js";
import { hashToken, type TokenKind } from "./tokens.js";

export interface DisplayRecord {
  name: string;
  label: string;
  profile: DisplayProfile;
  probe: boolean;
  createdAt: number;
}

export interface TokenPrincipal {
  kind: TokenKind;
  name: string;
  /** Bound display for display and verifier tokens. */
  display: string | null;
}

export type ContentKind = "html" | "url";
export type ContentStatus = "pending" | "shown" | "error" | "timeout" | "offline";

export interface ContentRecord {
  id: string;
  display: string;
  kind: ContentKind;
  title: string | null;
  html: string | null;
  url: string | null;
  createdAt: number;
  status: ContentStatus;
  statusDetail: string | null;
  statusAt: number | null;
}

const SCHEMA_V1 = `
CREATE TABLE displays (
  name TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  profile TEXT NOT NULL,
  probe INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE tokens (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('caller', 'display', 'verifier')),
  name TEXT NOT NULL,
  display TEXT REFERENCES displays(name) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER
);
CREATE TABLE contents (
  id TEXT PRIMARY KEY,
  display TEXT NOT NULL REFERENCES displays(name) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('html', 'url')),
  title TEXT,
  html TEXT,
  url TEXT,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  status_detail TEXT,
  status_at INTEGER
);
CREATE INDEX contents_display_created ON contents (display, created_at DESC);
`;

interface DisplayRow { name: string; label: string; profile: string; probe: number; created_at: number }
interface ContentRow {
  id: string; display: string; kind: ContentKind; title: string | null; html: string | null; url: string | null;
  created_at: number; status: ContentStatus; status_detail: string | null; status_at: number | null;
}

function toDisplay(row: DisplayRow): DisplayRecord {
  return { name: row.name, label: row.label, profile: JSON.parse(row.profile), probe: row.probe === 1, createdAt: row.created_at };
}

function toContent(row: ContentRow): ContentRecord {
  return {
    id: row.id, display: row.display, kind: row.kind, title: row.title, html: row.html, url: row.url,
    createdAt: row.created_at, status: row.status, statusDetail: row.status_detail, statusAt: row.status_at,
  };
}

export class Store {
  readonly db: Database.Database;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.migrate();
  }

  private migrate(): void {
    const version = this.db.pragma("user_version", { simple: true }) as number;
    if (version < 1) {
      this.db.transaction(() => {
        this.db.exec(SCHEMA_V1);
        this.db.pragma("user_version = 1");
      })();
    }
  }

  close(): void {
    this.db.close();
  }

  // --- displays ---

  addDisplay(name: string, label: string, profile: DisplayProfile, probe = false): void {
    this.db
      .prepare("INSERT INTO displays (name, label, profile, probe, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(name, label, JSON.stringify(profile), probe ? 1 : 0, Date.now());
  }

  updateDisplay(name: string, label: string, profile: DisplayProfile): void {
    this.db.prepare("UPDATE displays SET label = ?, profile = ? WHERE name = ?").run(label, JSON.stringify(profile), name);
  }

  removeDisplay(name: string): boolean {
    return this.db.prepare("DELETE FROM displays WHERE name = ?").run(name).changes > 0;
  }

  getDisplay(name: string): DisplayRecord | null {
    const row = this.db.prepare("SELECT * FROM displays WHERE name = ?").get(name) as DisplayRow | undefined;
    return row ? toDisplay(row) : null;
  }

  listDisplays(): DisplayRecord[] {
    return (this.db.prepare("SELECT * FROM displays ORDER BY name").all() as DisplayRow[]).map(toDisplay);
  }

  // --- tokens ---

  addToken(kind: TokenKind, name: string, display: string | null, token: string): void {
    this.db
      .prepare("INSERT INTO tokens (kind, name, display, token_hash, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(kind, name, display, hashToken(token), Date.now());
  }

  removeTokens(kind: TokenKind, name: string): number {
    return this.db.prepare("DELETE FROM tokens WHERE kind = ? AND name = ?").run(kind, name).changes;
  }

  listTokens(kind: TokenKind): { name: string; display: string | null; createdAt: number; lastUsedAt: number | null }[] {
    return (
      this.db
        .prepare("SELECT name, display, created_at, last_used_at FROM tokens WHERE kind = ? ORDER BY name")
        .all(kind) as { name: string; display: string | null; created_at: number; last_used_at: number | null }[]
    ).map((r) => ({ name: r.name, display: r.display, createdAt: r.created_at, lastUsedAt: r.last_used_at }));
  }

  resolveToken(token: string): TokenPrincipal | null {
    if (!token || token.length > 200) return null;
    const hash = hashToken(token);
    const row = this.db.prepare("SELECT id, kind, name, display FROM tokens WHERE token_hash = ?").get(hash) as
      | { id: number; kind: TokenKind; name: string; display: string | null }
      | undefined;
    if (!row) return null;
    this.db.prepare("UPDATE tokens SET last_used_at = ? WHERE id = ?").run(Date.now(), row.id);
    return { kind: row.kind, name: row.name, display: row.display };
  }

  // --- contents ---

  addContent(c: { id: string; display: string; kind: ContentKind; title?: string | null; html?: string | null; url?: string | null }, historyLimit: number): void {
    this.db.transaction(() => {
      this.db
        .prepare("INSERT INTO contents (id, display, kind, title, html, url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(c.id, c.display, c.kind, c.title ?? null, c.html ?? null, c.url ?? null, Date.now());
      if (historyLimit > 0) {
        this.db
          .prepare(
            `DELETE FROM contents WHERE display = ? AND id NOT IN (
               SELECT id FROM contents WHERE display = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)`,
          )
          .run(c.display, c.display, historyLimit);
      }
    })();
  }

  setContentStatus(id: string, status: ContentStatus, detail?: string | null): void {
    this.db
      .prepare("UPDATE contents SET status = ?, status_detail = ?, status_at = ? WHERE id = ?")
      .run(status, detail ?? null, Date.now(), id);
  }

  getContent(id: string): ContentRecord | null {
    const row = this.db.prepare("SELECT * FROM contents WHERE id = ?").get(id) as ContentRow | undefined;
    return row ? toContent(row) : null;
  }

  latestContent(display: string): ContentRecord | null {
    const row = this.db
      .prepare("SELECT * FROM contents WHERE display = ? ORDER BY created_at DESC, rowid DESC LIMIT 1")
      .get(display) as ContentRow | undefined;
    return row ? toContent(row) : null;
  }

  history(display: string, limit: number): ContentRecord[] {
    return (
      this.db
        .prepare("SELECT * FROM contents WHERE display = ? ORDER BY created_at DESC, rowid DESC LIMIT ?")
        .all(display, limit) as ContentRow[]
    ).map(toContent);
  }
}
