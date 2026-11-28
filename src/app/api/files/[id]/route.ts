import { z } from "zod";

import { getCurrentUser, isStaff } from "@/server/auth/guards";
import { db } from "@/server/db";
import { getStorage, StorageNotFoundError } from "@/server/storage";

export const runtime = "nodejs";

const idSchema = z.uuid();

function jsonError(status: number, message: string) {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

/** RFC 6266: filename ASCII aman + filename* UTF-8. */
function contentDisposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export async function GET(_request: Request, ctx: RouteContext<"/api/files/[id]">) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Silakan masuk terlebih dahulu.");

  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return jsonError(404, "File tidak ditemukan.");

  const file = await db.file.findUnique({
    where: { id },
    select: { id: true, storageKey: true, originalName: true, mime: true, sizeBytes: true },
  });
  if (!file) return jsonError(404, "File tidak ditemukan.");

  if (!isStaff(user.role)) {
    // Praktikan: hanya materi modul terbit yang sudah dibuka.
    // (Tahap 3: tambahkan file TA milik sendiri.)
    const allowed = await db.module.findFirst({
      where: { materialFileId: file.id, isPublished: true, openAt: { lte: new Date() } },
      select: { id: true },
    });
    // 404 (bukan 403) agar keberadaan file tidak bocor.
    if (!allowed) return jsonError(404, "File tidak ditemukan.");
  }

  try {
    const { stream, size } = await getStorage().getStream(file.storageKey);
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": file.mime,
        "Content-Length": String(size),
        "Content-Disposition": contentDisposition(file.originalName),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof StorageNotFoundError) return jsonError(404, "File tidak ditemukan.");
    throw err;
  }
}
