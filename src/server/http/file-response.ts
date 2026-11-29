import "server-only";

import { z } from "zod";

import { getCurrentUser } from "@/server/auth/guards";
import { db } from "@/server/db";
import { userCanReadFile } from "@/server/services/submission.service";
import { getStorage, StorageNotFoundError } from "@/server/storage";

const idSchema = z.uuid();

function jsonError(status: number, message: string) {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

/** RFC 6266: filename ASCII aman + filename* UTF-8. */
function contentDisposition(kind: "attachment" | "inline", name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/**
 * Kirim file dari storage. Akses: asisten/admin semua file; praktikan hanya
 * materi modul yang sudah dibuka atau file Tugas Awal miliknya sendiri.
 * File yang tidak boleh dibaca dijawab 404 agar keberadaannya tidak bocor.
 */
export async function serveFile(rawId: string, disposition: "attachment" | "inline") {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Silakan masuk terlebih dahulu.");
  if (!idSchema.safeParse(rawId).success) return jsonError(404, "File tidak ditemukan.");

  const file = await db.file.findUnique({
    where: { id: rawId },
    select: { id: true, storageKey: true, originalName: true, mime: true },
  });
  if (!file || !(await userCanReadFile(user, file.id))) return jsonError(404, "File tidak ditemukan.");
  // Tampilan inline hanya untuk PDF (sudah diverifikasi magic bytes saat diunggah).
  if (disposition === "inline" && file.mime !== "application/pdf") disposition = "attachment";

  try {
    const { stream, size } = await getStorage().getStream(file.storageKey);
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": file.mime,
        "Content-Length": String(size),
        "Content-Disposition": contentDisposition(disposition, file.originalName),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof StorageNotFoundError) return jsonError(404, "File tidak ditemukan.");
    throw err;
  }
}
