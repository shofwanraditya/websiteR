import "server-only";

import { createHash, randomBytes } from "node:crypto";

/** Token sesi: 32 byte acak, base64url (43 karakter). Hanya disimpan di cookie. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** ID sesi di DB = SHA-256 hex dari token. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Bentuk token valid: 32 byte base64url = 43 karakter. */
export function isWellFormedToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}
