import "server-only";

import { isActiveExam } from "@/lib/exam/access";
import { remainingMs } from "@/lib/exam/timer";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

import { writeAuditLog } from "./audit.service";
import { ServiceError } from "./errors";

function assertStaff(actor: SessionUser) {
  if (actor.role !== "ASISTEN" && actor.role !== "ADMIN") {
    throw new ServiceError("FORBIDDEN", "Hanya asisten yang dapat memantau Tes Awal.");
  }
}

/** Data monitoring satu Tes Awal: satu baris per praktikan terdaftar. */
export async function getMonitoringData(actor: SessionUser, testId: string, shiftId?: string) {
  assertStaff(actor);
  const now = new Date();
  const test = await db.test.findUnique({
    where: { id: testId },
    select: {
      id: true,
      title: true,
      durationMinutes: true,
      maxViolations: true,
      isPublished: true,
      module: { select: { orderNo: true, title: true, academicPeriod: true } },
    },
  });
  if (!test) return null;
  const [enrollments, sessions, shifts] = await Promise.all([
    db.shiftEnrollment.findMany({
      where: { academicPeriod: test.module.academicPeriod, ...(shiftId ? { shiftId } : {}), user: { role: "PRAKTIKAN" } },
      select: { user: { select: { id: true, nim: true, name: true } }, shift: { select: { id: true, code: true } } },
    }),
    db.examSession.findMany({
      where: { testId },
      select: {
        id: true,
        userId: true,
        status: true,
        expiresAt: true,
        violationCount: true,
        score: true,
        maxScore: true,
        submitReason: true,
        startedAt: true,
      },
    }),
    db.shift.findMany({
      where: { academicPeriod: test.module.academicPeriod },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);
  const byUser = new Map(sessions.map((s) => [s.userId, s] as const));
  const rows = enrollments
    .map((e) => {
      const s = byUser.get(e.user.id) ?? null;
      return {
        user: e.user,
        shift: e.shift,
        sessionId: s?.id ?? null,
        status: s?.status ?? null,
        remainingMs: s && isActiveExam(s.status) ? remainingMs(s.expiresAt, now) : null,
        violationCount: s?.violationCount ?? 0,
        score: s?.score != null ? Number(s.score) : null,
        maxScore: s?.maxScore != null ? Number(s.maxScore) : null,
        submitReason: s?.submitReason ?? null,
      };
    })
    .sort((a, b) => (a.user.nim ?? "").localeCompare(b.user.nim ?? ""));
  return { test, rows, shifts, serverNow: now };
}

/** Detail audit log proctoring satu sesi (modal). */
export async function getSessionAuditLog(actor: SessionUser, sessionId: string) {
  assertStaff(actor);
  const session = await db.examSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      violationCount: true,
      startedAt: true,
      submittedAt: true,
      submitReason: true,
      score: true,
      maxScore: true,
      user: { select: { nim: true, name: true } },
      test: { select: { title: true, maxViolations: true } },
    },
  });
  if (!session) return null;
  const events = await db.proctorEvent.findMany({
    where: { sessionId },
    orderBy: { serverTs: "asc" },
    select: { id: true, type: true, isViolation: true, counted: true, description: true, clientTs: true, serverTs: true },
  });
  return {
    session: {
      ...session,
      score: session.score != null ? Number(session.score) : null,
      maxScore: session.maxScore != null ? Number(session.maxScore) : null,
    },
    events: events.map((e) => ({ ...e, id: e.id.toString() })),
  };
}

/** Reset sesi ujian: hapus (jawaban & event ikut cascade) agar praktikan dapat mengulang. */
export async function resetExamSession(actor: SessionUser, sessionId: string) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM exam_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
    const session = await tx.examSession.findUnique({
      where: { id: sessionId },
      select: { id: true, testId: true, userId: true, status: true, score: true, maxScore: true, violationCount: true },
    });
    if (!session) throw new ServiceError("NOT_FOUND", "Sesi tidak ditemukan.");
    await tx.examSession.delete({ where: { id: sessionId } });
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: "exam.session.reset",
      entity: "exam_session",
      entityId: sessionId,
      before: {
        testId: session.testId,
        userId: session.userId,
        status: session.status,
        score: session.score,
        maxScore: session.maxScore,
        violationCount: session.violationCount,
      },
    });
    return { testId: session.testId, userId: session.userId };
  });
}
