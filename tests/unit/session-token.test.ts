import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { generateSessionToken, hashSessionToken, isWellFormedToken } from "@/server/auth/token";

describe("session token", () => {
  it("token 32 byte base64url (43 karakter, tanpa padding)", () => {
    const t = generateSessionToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(t, "base64url")).toHaveLength(32);
    expect(isWellFormedToken(t)).toBe(true);
  });

  it("token selalu unik", () => {
    const set = new Set(Array.from({ length: 200 }, () => generateSessionToken()));
    expect(set.size).toBe(200);
  });

  it("id sesi = SHA-256 hex dari token, deterministik", () => {
    const t = generateSessionToken();
    const id = hashSessionToken(t);
    expect(id).toMatch(/^[a-f0-9]{64}$/);
    expect(id).toBe(createHash("sha256").update(t).digest("hex"));
    expect(hashSessionToken(t)).toBe(id);
    expect(id).not.toContain(t);
  });

  it("menolak token berformat salah", () => {
    expect(isWellFormedToken("")).toBe(false);
    expect(isWellFormedToken("a".repeat(42))).toBe(false);
    expect(isWellFormedToken(`${"a".repeat(42)}=`)).toBe(false);
    expect(isWellFormedToken(`${"a".repeat(42)}/`)).toBe(false);
  });
});
