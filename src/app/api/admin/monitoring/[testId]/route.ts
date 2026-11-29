import { z } from "zod";

import { getCurrentUser, isStaff } from "@/server/auth/guards";
import { json } from "@/server/http/exam-api";
import { getMonitoringData } from "@/server/services/monitoring.service";

export const runtime = "nodejs";

const idSchema = z.uuid();

/** Polling monitoring (5 dtk di klien). Hanya baca; dilindungi peran staf. */
export async function GET(request: Request, ctx: { params: Promise<{ testId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return json({ error: "Sesi login berakhir." }, 401);
  if (!isStaff(user.role)) return json({ error: "Akses ditolak." }, 403);
  const { testId } = await ctx.params;
  if (!idSchema.safeParse(testId).success) return json({ error: "Tes tidak valid." }, 400);
  const shiftParam = new URL(request.url).searchParams.get("shiftId");
  const shiftId = shiftParam && idSchema.safeParse(shiftParam).success ? shiftParam : undefined;
  const data = await getMonitoringData(user, testId, shiftId);
  if (!data) return json({ error: "Tes tidak ditemukan." }, 404);
  return json({ ok: true, ...data });
}
