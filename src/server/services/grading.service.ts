import "server-only";

import { formatJakartaIso } from "@/lib/datetime";
import { planReset } from "@/lib/ta/submission-plan";
import type { GradeInput } from "@/lib/validation/grade";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

import { writeAuditLog } from "./audit.service";
import { ServiceError } from "./errors";
import { discardBlob } from "./file.service";
import { activeAcademicPeriod } from "./module.service";

function assertStaff(actor: SessionUser) {
  if (actor.role !== "ASISTEN" && actor.role !== "ADMIN") {
    throw new ServiceError("FORBIDDEN", "Hanya asisten yang dapat menilai Tugas Awal.");
  }
}

// ───────────────────────── Query ─────────────────────────

/** Ringkasan per modul periode aktif: jumlah terkumpul, terlambat, dinilai. */
export async function listModulesForGrading(actor: SessionUser) {
  assertStaff(actor);
  const period = activeAcademicPeriod();
  const [modules, submissions, enrolled] = await Promise.all([
    db.module.findMany({
      where: { academicPeriod: period },
      orderBy: { orderNo: "asc" },
      select: { id: true, orderNo: true, title: true, deadlineAt: true, isPublished: true },
    }),
    db.taSubmission.findMany({
      where: { module: { academicPeriod: period } },
      select: { moduleId: true, isLate: true, grade: { select: { score: true } } },
    }),
    db.shiftEnrollment.count({ where: { academicPeriod: period } }),
  ]);
  return {
    period,
    enrolled,
    modules: modules.map((m) => {
      const subs = submissions.filter((s) => s.moduleId === m.id);
      return {
        ...m,
        submitted: subs.length,
        late: subs.filter((s) => s.isLate).length,
        graded: subs.filter((s) => s.grade).length,
      };
    }),
  };
}

async function getModuleInPeriod(moduleId: string) {
  const mod = await db.module.findUnique({
    where: { id: moduleId },
    select: { id: true, orderNo: true, title: true, slug: true, academicPeriod: true, deadlineAt: true, lateUntil: true },
  });
  if (!mod) throw new ServiceError("NOT_FOUND", "Modul tidak ditemukan.");
  return mod;
}

/** Semua praktikan terdaftar pada periode modul, beserta pengumpulannya (bila ada). */
export async function listSubmissionsForModule(actor: SessionUser, moduleId: string, shiftId?: string) {
  assertStaff(actor);
  const mod = await getModuleInPeriod(moduleId);
  const [enrollments, submissions, shifts] = await Promise.all([
    db.shiftEnrollment.findMany({
      where: { academicPeriod: mod.academicPeriod, ...(shiftId ? { shiftId } : {}), user: { role: "PRAKTIKAN" } },
      select: {
        user: { select: { id: true, nim: true, name: true } },
        shift: { select: { id: true, code: true } },
      },
    }),
    db.taSubmission.findMany({
      where: { moduleId },
      select: {
        id: true,
        userId: true,
        submittedAt: true,
        isLate: true,
        revision: true,
        grade: { select: { score: true, feedback: true, gradedAt: true, grader: { select: { name: true } } } },
      },
    }),
    db.shift.findMany({
      where: { academicPeriod: mod.academicPeriod },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);
  const byUser = new Map(submissions.map((s) => [s.userId, s]));
  const rows = enrollments
    .map((e) => ({ user: e.user, shift: e.shift, submission: byUser.get(e.user.id) ?? null }))
    .sort((a, b) => (a.user.nim ?? "").localeCompare(b.user.nim ?? ""));
  return { module: mod, rows, shifts };
}

export async function getSubmissionForGrading(actor: SessionUser, moduleId: string, submissionId: string) {
  assertStaff(actor);
  const sub = await db.taSubmission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      moduleId: true,
      kind: true,
      submittedAt: true,
      isLate: true,
      revision: true,
      user: { select: { id: true, nim: true, name: true } },
      file: { select: { id: true, originalName: true, sizeBytes: true, mime: true } },
      grade: { select: { score: true, feedback: true, gradedAt: true, grader: { select: { name: true } } } },
      module: {
        select: { id: true, orderNo: true, title: true, academicPeriod: true, deadlineAt: true },
      },
    },
  });
  if (!sub || sub.moduleId !== moduleId) return null;
  const enrollment = await db.shiftEnrollment.findUnique({
    where: { userId_academicPeriod: { userId: sub.user.id, academicPeriod: sub.module.academicPeriod } },
    select: { shift: { select: { code: true, name: true } } },
  });
  // Pengumpulan berikutnya yang belum dinilai (urut NIM) untuk navigasi cepat.
  const next = await db.taSubmission.findFirst({
    where: { moduleId, grade: null, NOT: { id: sub.id } },
    orderBy: { user: { nim: "asc" } },
    select: { id: true },
  });
  return { ...sub, shift: enrollment?.shift ?? null, nextUngradedId: next?.id ?? null };
}

// ───────────────────────── Mutasi ─────────────────────────

/**
 * Simpan / perbarui nilai. `revision` dari form harus sama dengan revisi
 * pengumpulan saat ini — mencegah menilai file lama yang sudah diganti.
 */
export async function gradeSubmission(actor: SessionUser, submissionId: string, input: GradeInput) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM ta_submissions WHERE id = ${submissionId}::uuid FOR UPDATE`;
    const sub = await tx.taSubmission.findUnique({
      where: { id: submissionId },
      select: { id: true, revision: true, grade: { select: { score: true, feedback: true, gradedBy: true } } },
    });
    if (!sub) throw new ServiceError("NOT_FOUND", "Pengumpulan tidak ditemukan (mungkin sudah di-reset).");
    if (sub.revision !== input.revision) {
      throw new ServiceError(
        "CONFLICT",
        "Praktikan baru saja mengganti file. Muat ulang halaman dan periksa file terbaru sebelum menilai.",
      );
    }
    const grade = await tx.taGrade.upsert({
      where: { submissionId },
      create: { submissionId, score: input.score, feedback: input.feedback, gradedBy: actor.id },
      update: { score: input.score, feedback: input.feedback, gradedBy: actor.id, gradedAt: new Date() },
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: sub.grade ? "ta.grade.update" : "ta.grade.create",
      entity: "ta_submission",
      entityId: submissionId,
      before: sub.grade,
      after: { score: grade.score, feedback: grade.feedback, gradedBy: grade.gradedBy, revision: sub.revision },
    });
    return grade;
  });
}

/** Reset: hapus pengumpulan + nilai + file agar praktikan dapat mengumpulkan ulang. */
export async function resetSubmission(actor: SessionUser, submissionId: string) {
  assertStaff(actor);
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM ta_submissions WHERE id = ${submissionId}::uuid FOR UPDATE`;
    const sub = await tx.taSubmission.findUnique({
      where: { id: submissionId },
      include: {
        file: { select: { id: true, storageKey: true, originalName: true, sha256: true } },
        grade: { select: { score: true, feedback: true, gradedBy: true, gradedAt: true } },
      },
    });
    if (!sub) throw new ServiceError("NOT_FOUND", "Pengumpulan tidak ditemukan.");
    const plan = planReset(sub);
    await tx.taSubmission.delete({ where: { id: plan.submissionId } }); // nilai ikut terhapus (cascade)
    if (plan.fileId) await tx.file.delete({ where: { id: plan.fileId } });
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: "ta.reset",
      entity: "ta_submission",
      entityId: submissionId,
      before: {
        moduleId: sub.moduleId,
        userId: sub.userId,
        submittedAt: sub.submittedAt,
        isLate: sub.isLate,
        revision: sub.revision,
        file: sub.file ? { originalName: sub.file.originalName, sha256: sub.file.sha256 } : null,
        grade: sub.grade,
      },
    });
    return { moduleId: sub.moduleId, storageKey: plan.storageKey };
  });
  if (result.storageKey) await discardBlob(result.storageKey);
  return result;
}

// ───────────────────────── Ekspor ─────────────────────────

export const EXPORT_HEADER = ["NIM", "Nama", "Shift", "Submitted At", "Is Late", "Score", "Feedback"];

/**
 * Baris CSV: satu baris per (modul, praktikan terdaftar). Praktikan yang belum
 * mengumpulkan tetap muncul dengan kolom kosong. Ekspor semua modul
 * menambahkan kolom "Modul" di depan.
 */
export async function buildGradeExport(actor: SessionUser, moduleId: string | null) {
  assertStaff(actor);
  const period = activeAcademicPeriod();
  const modules = moduleId
    ? [await getModuleInPeriod(moduleId)]
    : await db.module.findMany({
        where: { academicPeriod: period },
        orderBy: { orderNo: "asc" },
        select: { id: true, orderNo: true, title: true, slug: true, academicPeriod: true, deadlineAt: true, lateUntil: true },
      });
  const rows: (string | number | boolean | null)[][] = [];
  for (const m of modules) {
    const { rows: list } = await listSubmissionsForModule(actor, m.id);
    for (const r of list) {
      const s = r.submission;
      const base = [
        r.user.nim,
        r.user.name,
        r.shift.code,
        s ? formatJakartaIso(s.submittedAt) : "",
        s ? (s.isLate ? "true" : "false") : "",
        s?.grade ? s.grade.score : "",
        s?.grade ? s.grade.feedback : "",
      ];
      rows.push(moduleId ? base : [`M${String(m.orderNo).padStart(2, "0")}`, ...base]);
    }
  }
  const header = moduleId ? EXPORT_HEADER : ["Modul", ...EXPORT_HEADER];
  const label = moduleId ? (modules[0]?.slug ?? "modul") : "semua-modul";
  return { header, rows, filename: `nilai-ta-${label}.csv` };
}
