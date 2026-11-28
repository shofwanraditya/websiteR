import "server-only";

import { parseIdentifier } from "@/lib/validation/auth";
import { db } from "@/server/db";

import { verifyDummyPassword, verifyPassword } from "./password";
import type { SessionUser } from "./session";

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export type LoginResult =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: "INVALID" | "RATE_LIMITED" };

/**
 * Verifikasi kredensial dengan rate limit per identifier
 * (5 kegagalan / 15 menit). Hasil gagal sengaja generik.
 */
export async function attemptLogin(
  rawIdentifier: string,
  password: string,
  ip: string | null,
): Promise<LoginResult> {
  const ident = parseIdentifier(rawIdentifier);
  const identifierKey = `${ident.kind}:${ident.value}`.slice(0, 255);

  const since = new Date(Date.now() - LOGIN_WINDOW_MS);
  const failures = await db.loginAttempt.count({
    where: { identifier: identifierKey, success: false, createdAt: { gte: since } },
  });
  if (failures >= LOGIN_MAX_FAILURES) {
    return { ok: false, reason: "RATE_LIMITED" };
  }

  const user = await db.user.findUnique({
    where: ident.kind === "email" ? { email: ident.value } : { nim: ident.value },
    select: {
      id: true,
      name: true,
      email: true,
      nim: true,
      role: true,
      isActive: true,
      passwordHash: true,
    },
  });

  let valid = false;
  if (user) {
    valid = await verifyPassword(user.passwordHash, password);
  } else {
    await verifyDummyPassword(password);
  }
  // Akun nonaktif diperlakukan sama dengan kredensial salah.
  const success = valid && !!user?.isActive;

  await db.loginAttempt.create({
    data: { identifier: identifierKey, ip: ip?.slice(0, 64) ?? null, success },
  });

  if (!success || !user) return { ok: false, reason: "INVALID" };

  return {
    ok: true,
    user: { id: user.id, name: user.name, email: user.email, nim: user.nim, role: user.role },
  };
}
