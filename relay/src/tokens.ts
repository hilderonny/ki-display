import { createHash, randomBytes } from "node:crypto";

export type TokenKind = "caller" | "display" | "verifier";

const PREFIX: Record<TokenKind, string> = { caller: "kdc_", display: "kdd_", verifier: "kdv_" };

export function generateToken(kind: TokenKind): string {
  return PREFIX[kind] + randomBytes(32).toString("base64url");
}

/** Tokens are high-entropy, so a plain SHA-256 is sufficient for storage and lookup. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function generateContentId(): string {
  return randomBytes(16).toString("base64url");
}

export const CONTENT_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/** Display names: lowercase, digits, dash. Names starting with "_" are reserved for probe displays. */
export const DISPLAY_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
export const PROBE_DISPLAY_NAME = "_verify";
