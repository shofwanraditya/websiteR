import "server-only";

import { headers } from "next/headers";

/** Host yang diizinkan sebagai Origin untuk mutasi. */
function allowedOrigins(host: string | null): Set<string> {
  const set = new Set<string>();
  const configured = process.env.APP_ORIGIN;
  if (configured) {
    try {
      set.add(new URL(configured).origin);
    } catch {
      // abaikan APP_ORIGIN yang tidak valid
    }
  }
  if (host) {
    set.add(`http://${host}`);
    set.add(`https://${host}`);
  }
  return set;
}

/**
 * Validasi header Origin terhadap host aplikasi (pertahanan CSRF berlapis).
 * Berbeda dengan pemeriksaan bawaan Server Actions, permintaan TANPA Origin
 * juga ditolak.
 */
export function isSameOrigin(origin: string | null, host: string | null): boolean {
  if (!origin) return false;
  let normalized: string;
  try {
    normalized = new URL(origin).origin;
  } catch {
    return false;
  }
  return allowedOrigins(host).has(normalized);
}

export class OriginError extends Error {
  constructor() {
    super("Origin tidak valid");
    this.name = "OriginError";
  }
}

/** Untuk Server Actions. Lempar OriginError jika Origin tidak cocok. */
export async function assertSameOriginAction(): Promise<void> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!isSameOrigin(h.get("origin"), host)) throw new OriginError();
}

/** Untuk Route Handler mutasi kustom (POST/PUT/PATCH/DELETE). */
export function verifyRequestOrigin(request: Request): boolean {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return isSameOrigin(request.headers.get("origin"), host);
}

export async function getRequestMeta(): Promise<{
  ip: string | null;
  userAgent: string | null;
}> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ip: forwarded || h.get("x-real-ip") || null,
    userAgent: h.get("user-agent"),
  };
}
