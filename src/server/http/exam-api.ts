import "server-only";

import { z, type ZodType } from "zod";

import type { SessionUser } from "@/server/auth/session";
import { getCurrentUser } from "@/server/auth/guards";
import { verifyRequestOrigin } from "@/server/http/request";
import { ServiceError } from "@/server/services/errors";

const sessionIdSchema = z.uuid();

const STATUS: Record<string, number> = {
  VALIDATION: 400,
  CONFLICT: 409,
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  RATE_LIMITED: 429,
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/**
 * Pembungkus seragam untuk endpoint runtime ujian: cek origin, autentikasi,
 * validasi sessionId + body, lalu petakan ServiceError ke kode HTTP.
 */
export async function examPost<T>(
  request: Request,
  ctx: { params: Promise<{ sessionId: string }> },
  schema: ZodType<T>,
  run: (user: SessionUser, sessionId: string, input: T) => Promise<object>,
): Promise<Response> {
  if (!verifyRequestOrigin(request)) return json({ error: "Origin tidak valid" }, 403);
  const user = await getCurrentUser();
  if (!user) return json({ error: "Sesi login berakhir. Masuk ulang." }, 401);
  const { sessionId } = await ctx.params;
  if (!sessionIdSchema.safeParse(sessionId).success) return json({ error: "Sesi tidak valid" }, 400);
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return json({ error: "Data permintaan tidak valid" }, 400);
  try {
    const result = await run(user, sessionId, parsed.data);
    return json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof ServiceError) return json({ error: err.message }, STATUS[err.code] ?? 400);
    console.error("[exam-api]", err);
    return json({ error: "Terjadi kesalahan server." }, 500);
  }
}
