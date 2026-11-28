import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { Role } from "@/generated/prisma/client";
import { db } from "@/server/db";

// Pola sesi ala Lucia:
// - token acak 32 byte (base64url) hanya ada di cookie klien,
// - DB menyimpan SHA-256 hex dari token sebagai auth_sessions.id,
// - masa berlaku 7 hari, diperpanjang (sliding) bila sisa < setengahnya.

export const SESSION_COOKIE_NAME = "rnest_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_RENEW_THRESHOLD_MS = SESSION_TTL_MS / 2;

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Bentuk token valid: 32 byte base64url = 43 karakter. */
export function isWellFormedToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  nim: string | null;
  role: Role;
};

export type ValidatedSession = {
  sessionId: string;
  expiresAt: Date;
  user: SessionUser;
};

export async function createSession(
  userId: string,
  meta: { ip: string | null; userAgent: string | null },
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.authSession.create({
    data: {
      id: hashSessionToken(token),
      userId,
      expiresAt,
      ip: meta.ip?.slice(0, 64) ?? null,
      userAgent: meta.userAgent?.slice(0, 512) ?? null,
    },
  });
  return { token, expiresAt };
}

export async function validateSessionToken(
  token: string,
): Promise<ValidatedSession | null> {
  if (!isWellFormedToken(token)) return null;
  const sessionId = hashSessionToken(token);
  const row = await db.authSession.findUnique({
    where: { id: sessionId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          nim: true,
          role: true,
          isActive: true,
        },
      },
    },
  });
  if (!row) return null;

  const now = Date.now();
  if (row.expiresAt.getTime() <= now || !row.user.isActive) {
    await db.authSession.deleteMany({ where: { id: sessionId } });
    return null;
  }

  let expiresAt = row.expiresAt;
  if (expiresAt.getTime() - now < SESSION_RENEW_THRESHOLD_MS) {
    expiresAt = new Date(now + SESSION_TTL_MS);
    await db.authSession.update({
      where: { id: sessionId },
      data: { expiresAt },
    });
  }

  const { isActive: _isActive, ...user } = row.user;
  void _isActive;
  return { sessionId, expiresAt, user };
}

export async function invalidateSession(sessionId: string): Promise<void> {
  await db.authSession.deleteMany({ where: { id: sessionId } });
}

export async function invalidateUserSessions(userId: string): Promise<void> {
  await db.authSession.deleteMany({ where: { userId } });
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}
