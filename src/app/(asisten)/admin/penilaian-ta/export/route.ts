import { z } from "zod";

import { toCsv } from "@/lib/csv";
import { getCurrentUser, isStaff } from "@/server/auth/guards";
import { ServiceError } from "@/server/services/errors";
import { buildGradeExport } from "@/server/services/grading.service";

export const runtime = "nodejs";

const idSchema = z.uuid();

/**
 * Unduh rekap nilai Tugas Awal sebagai CSV. `?moduleId=` untuk satu modul;
 * tanpa parameter mengekspor semua modul periode aktif (kolom "Modul" di depan).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Silakan masuk terlebih dahulu.", { status: 401 });
  if (!isStaff(user.role)) return new Response("Akses ditolak.", { status: 403 });

  const raw = new URL(request.url).searchParams.get("moduleId");
  let moduleId: string | null = null;
  if (raw !== null) {
    if (!idSchema.safeParse(raw).success) return new Response("Modul tidak valid.", { status: 400 });
    moduleId = raw;
  }

  try {
    const { header, rows, filename } = await buildGradeExport(user, moduleId);
    return new Response(toCsv(header, rows), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof ServiceError && err.code === "NOT_FOUND") {
      return new Response("Modul tidak ditemukan.", { status: 404 });
    }
    throw err;
  }
}
