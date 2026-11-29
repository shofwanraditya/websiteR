import "server-only";

import type { TestConfigInput, TestWindowInput } from "@/lib/validation/question";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

import { writeAuditLog } from "./audit.service";
import { ServiceError } from "./errors";
import { activeAcademicPeriod } from "./module.service";

const ENTITY = "test";

function assertStaff(actor: SessionUser) {
  if (actor.role !== "ASISTEN" && actor.role !== "ADMIN") {
    throw new ServiceError("FORBIDDEN", "Hanya asisten yang dapat mengelola Tes Awal.");
  }
}

// ───────────────────────── Query ─────────────────────────

/** Daftar modul periode aktif dengan ringkasan tes-nya (untuk indeks Tes Awal). */
export async function listTestsForStaff(actor: SessionUser) {
  assertStaff(actor);
  const period = activeAcademicPeriod();
  const modules = await db.module.findMany({
    where: { academicPeriod: period },
    orderBy: { orderNo: "asc" },
    select: {
      id: true,
      orderNo: true,
      title: true,
      test: {
        select: {
          id: true,
          title: true,
          durationMinutes: true,
          isPublished: true,
          _count: { select: { windows: true, sessions: true } },
          questions: { where: { isActive: true }, select: { id: true, points: true } },
        },
      },
    },
  });
  return {
    period,
    modules: modules.map((m) => ({
      id: m.id,
      orderNo: m.orderNo,
      title: m.title,
      test: m.test
        ? {
            id: m.test.id,
            title: m.test.title,
            durationMinutes: m.test.durationMinutes,
            isPublished: m.test.isPublished,
            windows: m.test._count.windows,
            sessions: m.test._count.sessions,
            activeQuestions: m.test.questions.length,
            totalPoints: m.test.questions.reduce((s, q) => s + q.points, 0),
          }
        : null,
    })),
  };
}

/** Modul + tes (bila ada) untuk halaman konfigurasi Tes Awal. */
export async function getTestForModule(actor: SessionUser, moduleId: string) {
  assertStaff(actor);
  const mod = await db.module.findUnique({
    where: { id: moduleId },
    select: {
      id: true,
      orderNo: true,
      title: true,
      academicPeriod: true,
      test: {
        select: {
          id: true,
          title: true,
          durationMinutes: true,
          maxViolations: true,
          shuffleQuestions: true,
          shuffleOptions: true,
          questionCount: true,
          showResult: true,
          isPublished: true,
          windows: {
            orderBy: { openAt: "asc" },
            select: {
              id: true,
              openAt: true,
              closeAt: true,
              shift: { select: { id: true, code: true, name: true } },
            },
          },
          _count: { select: { sessions: true } },
          questions: { where: { isActive: true }, select: { id: true, points: true } },
        },
      },
    },
  });
  if (!mod) return null;
  const shifts = await db.shift.findMany({
    where: { academicPeriod: mod.academicPeriod },
    orderBy: { code: "asc" },
    select: { id: true, code: true, name: true },
  });
  return { module: mod, test: mod.test, shifts };
}

// ───────────────────────── Mutasi ─────────────────────────

function testData(input: TestConfigInput) {
  return {
    title: input.title,
    durationMinutes: input.durationMinutes,
    maxViolations: input.maxViolations,
    shuffleQuestions: input.shuffleQuestions,
    shuffleOptions: input.shuffleOptions,
    questionCount: input.questionCount,
    showResult: input.showResult,
  };
}

/** Buat atau perbarui tes untuk satu modul (relasi 1:1). */
export async function upsertTest(actor: SessionUser, moduleId: string, input: TestConfigInput) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    const mod = await tx.module.findUnique({ where: { id: moduleId }, select: { id: true } });
    if (!mod) throw new ServiceError("NOT_FOUND", "Modul tidak ditemukan.");
    const existing = await tx.test.findUnique({
      where: { moduleId },
      select: { id: true, title: true, durationMinutes: true, maxViolations: true, questionCount: true, showResult: true },
    });
    const row = await tx.test.upsert({
      where: { moduleId },
      create: { ...testData(input), moduleId },
      update: testData(input),
    });
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: existing ? "test.update" : "test.create",
      entity: ENTITY,
      entityId: row.id,
      before: existing,
      after: testData(input),
    });
    return row;
  });
}

/** Publikasikan / batalkan. Publikasi butuh >=1 soal aktif dan >=1 jendela. */
export async function setTestPublished(actor: SessionUser, testId: string, publish: boolean) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    const test = await tx.test.findUnique({
      where: { id: testId },
      select: {
        id: true,
        isPublished: true,
        _count: { select: { windows: true } },
        questions: { where: { isActive: true }, select: { id: true } },
      },
    });
    if (!test) throw new ServiceError("NOT_FOUND", "Tes tidak ditemukan.");
    if (publish) {
      if (test.questions.length === 0) {
        throw new ServiceError("CONFLICT", "Tes belum punya soal aktif. Tambahkan soal sebelum dipublikasikan.");
      }
      if (test._count.windows === 0) {
        throw new ServiceError("CONFLICT", "Tes belum punya jadwal shift. Atur jadwal sebelum dipublikasikan.");
      }
    }
    const after = await tx.test.update({ where: { id: testId }, data: { isPublished: publish } });
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: publish ? "test.publish" : "test.unpublish",
      entity: ENTITY,
      entityId: testId,
      before: { isPublished: test.isPublished },
      after: { isPublished: after.isPublished },
    });
    return after;
  });
}

export async function deleteTest(actor: SessionUser, testId: string) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    const test = await tx.test.findUnique({
      where: { id: testId },
      select: { id: true, moduleId: true, title: true, _count: { select: { sessions: true } } },
    });
    if (!test) throw new ServiceError("NOT_FOUND", "Tes tidak ditemukan.");
    if (test._count.sessions > 0) {
      throw new ServiceError(
        "CONFLICT",
        `Tes sudah memiliki ${test._count.sessions} sesi ujian sehingga tidak dapat dihapus. Batalkan publikasi saja.`,
      );
    }
    await tx.test.delete({ where: { id: testId } }); // soal, opsi, kunci, jendela ikut cascade
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: "test.delete",
      entity: ENTITY,
      entityId: testId,
      before: { moduleId: test.moduleId, title: test.title },
    });
    return { moduleId: test.moduleId };
  });
}

/** Ganti seluruh jadwal shift tes sekaligus (hapus lalu buat ulang). */
export async function replaceTestWindows(actor: SessionUser, testId: string, windows: TestWindowInput[]) {
  assertStaff(actor);
  const shiftIds = windows.map((w) => w.shiftId);
  if (new Set(shiftIds).size !== shiftIds.length) {
    throw new ServiceError("VALIDATION", "Setiap shift hanya boleh punya satu jadwal.");
  }
  return db.$transaction(async (tx) => {
    const test = await tx.test.findUnique({
      where: { id: testId },
      select: { id: true, module: { select: { academicPeriod: true } } },
    });
    if (!test) throw new ServiceError("NOT_FOUND", "Tes tidak ditemukan.");
    if (shiftIds.length > 0) {
      const valid = await tx.shift.count({
        where: { id: { in: shiftIds }, academicPeriod: test.module.academicPeriod },
      });
      if (valid !== shiftIds.length) {
        throw new ServiceError("VALIDATION", "Ada shift yang tidak sesuai periode modul.");
      }
    }
    await tx.testWindow.deleteMany({ where: { testId } });
    if (windows.length > 0) {
      await tx.testWindow.createMany({
        data: windows.map((w) => ({ testId, shiftId: w.shiftId, openAt: w.openAt, closeAt: w.closeAt })),
      });
    }
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: "test.windows.replace",
      entity: ENTITY,
      entityId: testId,
      after: { windows: windows.map((w) => ({ shiftId: w.shiftId, openAt: w.openAt, closeAt: w.closeAt })) },
    });
    return { count: windows.length };
  });
}
