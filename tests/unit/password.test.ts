import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/server/auth/password";

describe("password hashing (Argon2id)", () => {
  it("menghasilkan hash argon2id yang bisa diverifikasi", async () => {
    const h = await hashPassword("Rahasia#123");
    expect(h.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(h, "Rahasia#123")).toBe(true);
  });

  it("menolak kata sandi salah", async () => {
    const h = await hashPassword("Rahasia#123");
    expect(await verifyPassword(h, "rahasia#123")).toBe(false);
  });

  it("memakai salt acak (hash berbeda untuk input sama)", async () => {
    const [a, b] = await Promise.all([hashPassword("sama"), hashPassword("sama")]);
    expect(a).not.toBe(b);
  });

  it("mengembalikan false untuk hash rusak, bukan melempar error", async () => {
    expect(await verifyPassword("bukan-hash", "apa saja")).toBe(false);
  });
});
