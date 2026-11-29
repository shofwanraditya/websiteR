import "server-only";

import { SlidingWindowLimiter } from "@/lib/rate-limit";
import { canReadFile } from "@/lib/ta/access";
import { planSubmission } from "@/lib/ta/submission-plan";
import { evaluateSubmissionWindow, WINDOW_CLOSED_MESSAGE } from "@/lib/ta/window";
import { isMaterialVisible } from "@/lib/module-status";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

import { ServiceError, uniqueViolationTargets } from "./errors";
import { discardBlob, storeTaPdf, type StoredBlob } from "./file.service";
import { activeAcademicPeriod } from "./module.service";

// 10 unggahan per jam per (praktikan, modul). Disimpan di globalThis agar
// tidak ter-reset oleh hot reload di dev.
const globalForLimiter = globalThis as unknown as { taUploadLimiter?: SlidingWindowLimiter };
const uploadLimiter = (globalForLimiter.taUploadLimiter ??= new SlidingWindowLimiter(10, 60 * 60 * 1000));

export const UPLOADS_PER_HOUR = 10;

const submissionView = {
  id: true,
  moduleId: true,
  kind: true,
  submittedAt: true,
  isLate: true,
  revision: true,
  file: { select: { id: true, originalName: true, sizeBytes: true } },
  grade: { select: { score: true, feedback: true, gradedAt: true } },
} as const;

function assertPraktikan(actor: SessionUser) {
  if (actor.role !== "PRAKTIKAN") {
    throw new ServiceError("FORBIDDEN", "Hanya praktikan yang dapat mengumpulkan Tugas Awal.");
  }
}

/** Pengumpulan milik praktikan sendiri untuk satu modul. */
export async function getMySubmission(actor: SessionUser, moduleId: string) {
  return db.taSubmission.findUnique({
    where: { moduleId_userId: { moduleId, userId: actor.id } },
    select: submissionView,
  });
}

/** Semua pengumpulan praktikan pada periode aktif (untuk dashboard / Tugas Awal / Nilai). */
export async function listMySubmissions(actor: SessionUser) {
  return db.taSubmission.findMany({
    where: { userId: actor.id, module: { academicPeriod: activeAcademicPeriod(), isPublished: true } },
    select: submissionView,
  });
}

/**
 * Unggah / ganti PDF Tugas Awal. Semua aturan dicek di server:
 * peran, modul terbit & periode aktif, jendela waktu (terlambat ditandai),
 * rate limit, ukuran, magic bytes. Penggantian menaikkan `revision` dan
 * menghapus file lama lewat StorageDriver setelah transaksi berhasil.
 */
export async function submitTaPdf(actor: SessionUser, moduleId: string, file: File) {
  assertPraktikan(actor);
  const now = new Date();
  const mod = await db.module.findFirst({
    where: { id: moduleId, isPublished: true, academicPeriod: activeAcademicPeriod() },
    select: { id: true, slug: true, openAt: true, deadlineAt: true, latePolicy: true, lateUntil: true, taMaxSizeMb: true },
  });
  if (!mod) throw new ServiceError("NOT_FOUND", "Modul tidak ditemukan.");

  const window = evaluateSubmissionWindow(mod, now);
  if (!window.ok) throw new ServiceError("VALIDATION", WINDOW_CLOSED_MESSAGE[window.reason]);

  if (!uploadLimiter.consume(`${actor.id}:${mod.id}`, now.getTime())) {
    throw new ServiceError(
      "RATE_LIMITED",
      `Terlalu banyak unggahan untuk modul ini (maks. ${UPLOADS_PER_HOUR} per jam). Coba lagi nanti.`,
    );
  }

  const blob: StoredBlob = await storeTaPdf(file, mod.taMaxSizeMb);
  let staleStorageKey: string | null = null;
  try {
    const result = await db.$transaction(async (tx) => {
      // Kunci baris pengumpulan (bila ada) agar dua unggahan bersamaan berurutan.
      await tx.$queryRaw`SELECT id FROM ta_submissions WHERE module_id = ${mod.id}::uuid AND user_id = ${actor.id}::uuid FOR UPDATE`;
      const existing = await tx.taSubmission.findUnique({
        where: { moduleId_userId: { moduleId: mod.id, userId: actor.id } },
        select: {
          id: true,
          revision: true,
          fileId: true,
          file: { select: { id: true, storageKey: true } },
          grade: { select: { score: true } },
        },
      });
      const plan = planSubmission(existing, window.isLate);
      if (!plan.ok) {
        throw new ServiceError(
          "CONFLICT",
          "Tugas Awal sudah dinilai sehingga tidak dapat diganti. Hubungi asisten bila perlu di-reset.",
        );
      }
      const fileRow = await tx.file.create({ data: { ...blob, uploadedBy: actor.id } });
      const data = {
        kind: "FILE" as const,
        fileId: fileRow.id,
        githubUrl: null,
        submittedAt: now,
        isLate: plan.isLate,
        revision: plan.revision,
      };
      const submission =
        plan.mode === "create"
          ? await tx.taSubmission.create({ data: { ...data, moduleId: mod.id, userId: actor.id } })
          : await tx.taSubmission.update({ where: { id: existing!.id }, data });
      if (plan.staleFileId) await tx.file.delete({ where: { id: plan.staleFileId } });
      return { submission, staleStorageKey: plan.staleStorageKey };
    });
    staleStorageKey = result.staleStorageKey;
    return { ...result.submission, moduleSlug: mod.slug };
  } catch (err) {
    await discardBlob(blob.storageKey);
    if (uniqueViolationTargets(err)) {
      throw new ServiceError("CONFLICT", "Unggahan bersamaan terdeteksi. Muat ulang halaman lalu coba lagi.");
    }
    throw err;
  } finally {
    if (staleStorageKey) await discardBlob(staleStorageKey);
  }
}

/** Boleh membaca file? Staf: ya. Praktikan: materi modul terbuka, atau file TA miliknya. */
export async function userCanReadFile(actor: SessionUser, fileId: string): Promise<boolean> {
  if (actor.role === "ASISTEN" || actor.role === "ADMIN") return true;
  const [material, submission] = await Promise.all([
    db.module.findFirst({
      where: { materialFileId: fileId, isPublished: true },
      select: { openAt: true },
    }),
    db.taSubmission.findFirst({ where: { fileId }, select: { userId: true } }),
  ]);
  return canReadFile(actor, {
    isVisibleMaterial: material ? isMaterialVisible(material) : false,
    submissionOwnerId: submission?.userId ?? null,
  });
}
