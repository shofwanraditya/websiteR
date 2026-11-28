import "server-only";

import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";

import type { Role } from "@/generated/prisma/client";

import {
  SESSION_COOKIE_NAME,
  validateSessionToken,
  type ValidatedSession,
} from "./session";

/**
 * Sesi aktif untuk permintaan ini (di-memo per request via React cache).
 * Ini adalah pemeriksaan autentikasi SEBENARNYA; proxy.ts hanya mengecek
 * keberadaan cookie.
 */
export const getCurrentSession = cache(
  async (): Promise<ValidatedSession | null> => {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return validateSessionToken(token);
  },
);

export async function getCurrentUser() {
  return (await getCurrentSession())?.user ?? null;
}

/** Wajib login; jika tidak, arahkan ke /login. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Wajib login dengan salah satu peran; peran salah → halaman 403. */
export async function requireRole(roles: readonly Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) forbidden();
  return user;
}

export const STAFF_ROLES = ["ASISTEN", "ADMIN"] as const satisfies readonly Role[];
export const PRAKTIKAN_ROLES = ["PRAKTIKAN"] as const satisfies readonly Role[];

export function isStaff(role: Role): boolean {
  return (STAFF_ROLES as readonly Role[]).includes(role);
}

export function homePathFor(role: Role): string {
  return isStaff(role) ? "/admin/modul" : "/dashboard";
}
