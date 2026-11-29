import "server-only";

import type { ExamStatus, Prisma, ProctorEventType, SubmitReason } from "@/generated/prisma/client";
import { evaluateExamAccess, EXAM_ACCESS_MESSAGE, isActiveExam, isFinishedExam } from "@/lib/exam/access";
import { gradeExam, type GradableQuestion } from "@/lib/exam/scoring";
import { applyExamOrder, buildExamOrder, type ExamOrder } from "@/lib/exam/shuffle";
import { effectiveExpiry, isTimeUp, remainingMs } from "@/lib/exam/timer";
import { decideViolation, reachedViolationLimit, suspendsExam } from "@/lib/exam/violations";
import type { AnswerSaveInput, HeartbeatInput, ProctorEventInput } from "@/lib/validation/exam";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

import { ServiceError } from "./errors";
import { activeAcademicPeriod } from "./module.service";

type Tx = Prisma.TransactionClient;

function assertPraktikan(actor: SessionUser) {
  if (actor.role !== "PRAKTIKAN") {
    throw new ServiceError("FORBIDDEN", "Hanya praktikan yang dapat mengerjakan Tes Awal.");
  }
}

/** Soal (beserta kunci) untuk penilaian otomatis — tak pernah menyentuh klien. */
async function loadGradableQuestions(tx: Tx, questionIds: string[]): Promise<GradableQuestion[]> {
  if (questionIds.length === 0) return [];
  const qs = await tx.question.findMany({
    where: { id: { in: questionIds } },
    select: {
      id: true,
      type: true,
      points: true,
      options: { where: { isCorrect: true }, select: { id: true } },
      key: { select: { acceptedAnswers: true, matchMode: true } },
    },
  });
  return qs.map((q) =>
    q.type === "MCQ"
      ? { id: q.id, type: "MCQ", points: q.points, correctOptionId: q.options[0]?.id ?? null }
      : {
          id: q.id,
          type: q.type,
          points: q.points,
          acceptedAnswers: Array.isArray(q.key?.acceptedAnswers) ? (q.key.acceptedAnswers as string[]) : [],
          matchMode: q.key?.matchMode ?? "EXACT",
        },
  );
}

type FinalizableSession = { id: string; status: ExamStatus; questionOrder: unknown; expiresAt: Date };

/** Nilai otomatis lalu tutup sesi. Jawaban per soal diberi isCorrect & poin. */
async function finalizeSession(
  tx: Tx,
  session: FinalizableSession,
  status: Extract<ExamStatus, "SUBMITTED" | "EXPIRED" | "FLAGGED_DISQUALIFIED">,
  reason: SubmitReason,
  submittedAt: Date,
) {
  const questionIds = Array.isArray(session.questionOrder) ? (session.questionOrder as string[]) : [];
  const gradable = await loadGradableQuestions(tx, questionIds);
  const answers = await tx.examAnswer.findMany({
    where: { sessionId: session.id },
    select: { questionId: true, selectedOptionId: true, textAnswer: true },
  });
  const byQ = Object.fromEntries(answers.map((a) => [a.questionId, a] as const));
  const graded = gradeExam(gradable, byQ);
  for (const pq of graded.perQuestion) {
    if (byQ[pq.questionId]) {
      await tx.examAnswer.update({
        where: { sessionId_questionId: { sessionId: session.id, questionId: pq.questionId } },
        data: { isCorrect: pq.isCorrect, pointsAwarded: pq.pointsAwarded },
      });
    }
  }
  return tx.examSession.update({
    where: { id: session.id },
    data: { status, submitReason: reason, submittedAt, score: graded.score, maxScore: graded.maxScore },
  });
}

/** Bila timer sudah lewat dan sesi masih aktif, tutup sebagai EXPIRED. */
async function finalizeIfExpired(tx: Tx, session: FinalizableSession, now: Date) {
  if (isActiveExam(session.status) && isTimeUp(session.expiresAt, now)) {
    return finalizeSession(tx, session, "EXPIRED", "TIMEOUT", session.expiresAt);
  }
  return null;
}

// ───────────────────────── Daftar & mulai ─────────────────────────

/** Daftar Tes Awal terbit untuk praktikan + status sesinya + akses saat ini. */
export async function listMyTests(actor: SessionUser) {
  assertPraktikan(actor);
  const period = activeAcademicPeriod();
  const now = new Date();
  const enrollment = await db.shiftEnrollment.findUnique({
    where: { userId_academicPeriod: { userId: actor.id, academicPeriod: period } },
    select: { shiftId: true },
  });
  const shiftId = enrollment?.shiftId ?? null;
  const tests = await db.test.findMany({
    where: { isPublished: true, module: { academicPeriod: period, isPublished: true } },
    orderBy: { module: { orderNo: "asc" } },
    select: {
      id: true,
      title: true,
      durationMinutes: true,
      module: { select: { orderNo: true, title: true, slug: true } },
      windows: { select: { shiftId: true, openAt: true, closeAt: true } },
      sessions: { where: { userId: actor.id }, select: { status: true, score: true, maxScore: true } },
    },
  });
  return tests.map((t) => {
    const win = shiftId ? (t.windows.find((w) => w.shiftId === shiftId) ?? null) : null;
    const session = t.sessions[0] ?? null;
    const access = evaluateExamAccess(
      { isPublished: true, window: win ? { openAt: win.openAt, closeAt: win.closeAt } : null, sessionStatus: session?.status ?? null },
      now,
    );
    return {
      id: t.id,
      title: t.title,
      durationMinutes: t.durationMinutes,
      module: t.module,
      window: win ? { openAt: win.openAt, closeAt: win.closeAt } : null,
      status: session?.status ?? null,
      access,
    };
  });
}

/** Mulai sesi baru atau lanjutkan yang aktif. Mengembalikan id sesi. */
export async function startOrResumeSession(actor: SessionUser, testId: string): Promise<{ sessionId: string }> {
  assertPraktikan(actor);
  const period = activeAcademicPeriod();
  const now = new Date();
  const test = await db.test.findFirst({
    where: { id: testId, isPublished: true, module: { academicPeriod: period, isPublished: true } },
    select: {
      id: true,
      durationMinutes: true,
      shuffleQuestions: true,
      shuffleOptions: true,
      questionCount: true,
      questions: {
        where: { isActive: true },
        orderBy: { orderNo: "asc" },
        select: { id: true, options: { orderBy: { orderNo: "asc" }, select: { id: true } } },
      },
    },
  });
  if (!test) throw new ServiceError("NOT_FOUND", "Tes tidak ditemukan atau belum dibuka.");

  const enrollment = await db.shiftEnrollment.findUnique({
    where: { userId_academicPeriod: { userId: actor.id, academicPeriod: period } },
    select: { shiftId: true },
  });
  const window = enrollment
    ? await db.testWindow.findUnique({
        where: { testId_shiftId: { testId, shiftId: enrollment.shiftId } },
        select: { openAt: true, closeAt: true },
      })
    : null;

  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM exam_sessions WHERE test_id = ${testId}::uuid AND user_id = ${actor.id}::uuid FOR UPDATE`;
    const existing = await tx.examSession.findUnique({
      where: { testId_userId: { testId, userId: actor.id } },
      select: { id: true, status: true, expiresAt: true, questionOrder: true },
    });
    const access = evaluateExamAccess({ isPublished: true, window, sessionStatus: existing?.status ?? null }, now);
    if (!access.ok) throw new ServiceError("VALIDATION", EXAM_ACCESS_MESSAGE[access.reason]);

    if (existing && isActiveExam(existing.status)) {
      await finalizeIfExpired(tx, existing, now);
      return { sessionId: existing.id };
    }
    if (!window) throw new ServiceError("VALIDATION", EXAM_ACCESS_MESSAGE.NO_WINDOW);

    const order: ExamOrder = buildExamOrder(
      test.questions.map((q) => ({ id: q.id, optionIds: q.options.map((o) => o.id) })),
      {
        shuffleQuestions: test.shuffleQuestions,
        shuffleOptions: test.shuffleOptions,
        questionCount: test.questionCount,
        rng: Math.random,
      },
    );
    const created = await tx.examSession.create({
      data: {
        testId,
        userId: actor.id,
        status: "IN_PROGRESS",
        questionOrder: order.questionOrder,
        optionOrder: order.optionOrder,
        startedAt: now,
        expiresAt: effectiveExpiry(now, test.durationMinutes, window.closeAt),
        lastHeartbeatAt: now,
      },
      select: { id: true },
    });
    await tx.proctorEvent.create({
      data: { sessionId: created.id, type: "SESSION_STARTED", isViolation: false, counted: false, serverTs: now },
    });
    return { sessionId: created.id };
  });
}

// ───────────────────────── Tampilan klien ─────────────────────────

/** Keadaan sesi untuk klien. TIDAK PERNAH menyertakan kunci/opsi benar. */
export async function getSessionForClient(actor: SessionUser, sessionId: string) {
  assertPraktikan(actor);
  const now = new Date();
  return db.$transaction(async (tx) => {
    const session = await tx.examSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        status: true,
        startedAt: true,
        expiresAt: true,
        violationCount: true,
        score: true,
        maxScore: true,
        submitReason: true,
        questionOrder: true,
        optionOrder: true,
        test: {
          select: {
            title: true,
            maxViolations: true,
            showResult: true,
            module: { select: { orderNo: true, title: true } },
            windows: { select: { closeAt: true } },
          },
        },
        answers: { select: { questionId: true, selectedOptionId: true, textAnswer: true, clientSeq: true } },
      },
    });
    if (!session || session.userId !== actor.id) return null;

    const finalized = await finalizeIfExpired(tx, session, now);
    const status = finalized?.status ?? session.status;
    const score = finalized?.score ?? session.score;
    const maxScore = finalized?.maxScore ?? session.maxScore;

    const questionIds = Array.isArray(session.questionOrder) ? (session.questionOrder as string[]) : [];
    const questions = await tx.question.findMany({
      where: { id: { in: questionIds } },
      select: {
        id: true,
        type: true,
        prompt: true,
        codeSnippet: true,
        codeLanguage: true,
        points: true,
        options: { select: { id: true, text: true } },
      },
    });
    const optionsByQuestion = Object.fromEntries(questions.map((q) => [q.id, q.options] as const));
    const order = {
      questionOrder: questionIds,
      optionOrder: (session.optionOrder ?? {}) as Record<string, string[]>,
    };
    const ordered = applyExamOrder(questions, optionsByQuestion, order);

    const closed =
      session.test.windows.length > 0 && session.test.windows.every((w) => now.getTime() >= w.closeAt.getTime());
    const resultAllowed =
      isFinishedExam(status) &&
      (session.test.showResult === "AFTER_SUBMIT" || (session.test.showResult === "AFTER_CLOSE" && closed));

    return {
      id: session.id,
      status,
      active: isActiveExam(status),
      expiresAt: session.expiresAt,
      serverNow: now,
      remainingMs: remainingMs(session.expiresAt, now),
      violationCount: finalized?.violationCount ?? session.violationCount,
      maxViolations: session.test.maxViolations,
      submitReason: finalized?.submitReason ?? session.submitReason,
      title: session.test.title,
      module: session.test.module,
      questions: ordered.map((q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        codeSnippet: q.codeSnippet,
        codeLanguage: q.codeLanguage,
        points: q.points,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      })),
      answers: Object.fromEntries(
        session.answers.map(
          (a) => [a.questionId, { selectedOptionId: a.selectedOptionId, textAnswer: a.textAnswer, clientSeq: a.clientSeq }] as const,
        ),
      ),
      result: resultAllowed ? { score: Number(score ?? 0), maxScore: Number(maxScore ?? 0) } : null,
    };
  });
}

// ───────────────────────── Jawaban & submit ─────────────────────────

/** Simpan satu jawaban. clientSeq monotonic menolak penyimpanan basi. */
export async function saveAnswer(
  actor: SessionUser,
  sessionId: string,
  input: AnswerSaveInput,
): Promise<{ saved: boolean; status: ExamStatus }> {
  assertPraktikan(actor);
  const now = new Date();
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM exam_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
    const session = await tx.examSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true, status: true, expiresAt: true, questionOrder: true },
    });
    if (!session || session.userId !== actor.id) throw new ServiceError("NOT_FOUND", "Sesi tidak ditemukan.");
    const fin = await finalizeIfExpired(tx, session, now);
    if (fin || isFinishedExam(session.status)) {
      return { saved: false, status: fin?.status ?? session.status };
    }
    const questionIds = Array.isArray(session.questionOrder) ? (session.questionOrder as string[]) : [];
    if (!questionIds.includes(input.questionId)) {
      throw new ServiceError("VALIDATION", "Soal bukan bagian dari sesi ini.");
    }
    const existing = await tx.examAnswer.findUnique({
      where: { sessionId_questionId: { sessionId, questionId: input.questionId } },
      select: { clientSeq: true },
    });
    if (existing && input.clientSeq <= existing.clientSeq) {
      return { saved: false, status: session.status }; // jawaban basi
    }
    await tx.examAnswer.upsert({
      where: { sessionId_questionId: { sessionId, questionId: input.questionId } },
      create: {
        sessionId,
        questionId: input.questionId,
        selectedOptionId: input.selectedOptionId,
        textAnswer: input.textAnswer,
        clientSeq: input.clientSeq,
        savedAt: now,
      },
      update: {
        selectedOptionId: input.selectedOptionId,
        textAnswer: input.textAnswer,
        clientSeq: input.clientSeq,
        savedAt: now,
      },
    });
    return { saved: true, status: session.status };
  });
}

/** Submit manual. Bila timer sudah lewat, ditutup sebagai EXPIRED. Idempoten. */
export async function submitExam(actor: SessionUser, sessionId: string) {
  assertPraktikan(actor);
  const now = new Date();
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM exam_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
    const session = await tx.examSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true, status: true, questionOrder: true, expiresAt: true },
    });
    if (!session || session.userId !== actor.id) throw new ServiceError("NOT_FOUND", "Sesi tidak ditemukan.");
    if (isFinishedExam(session.status)) return { status: session.status, alreadyFinished: true };
    const timedOut = isTimeUp(session.expiresAt, now);
    const updated = await finalizeSession(
      tx,
      session,
      timedOut ? "EXPIRED" : "SUBMITTED",
      timedOut ? "TIMEOUT" : "MANUAL",
      timedOut ? session.expiresAt : now,
    );
    return { status: updated.status, alreadyFinished: false };
  });
}

// ───────────────────────── Proctoring ─────────────────────────

/** Mesin pelanggaran: transaksi dengan FOR UPDATE, dedup, force-submit. */
export async function recordProctorEvent(
  actor: SessionUser,
  sessionId: string,
  input: ProctorEventInput,
): Promise<{ status: ExamStatus; violationCount: number; maxViolations: number; forced: boolean }> {
  assertPraktikan(actor);
  const now = new Date();
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM exam_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
    const session = await tx.examSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        status: true,
        violationCount: true,
        questionOrder: true,
        expiresAt: true,
        test: { select: { maxViolations: true } },
      },
    });
    if (!session || session.userId !== actor.id) throw new ServiceError("NOT_FOUND", "Sesi tidak ditemukan.");
    const maxViolations = session.test.maxViolations;
    if (isFinishedExam(session.status)) {
      return { status: session.status, violationCount: session.violationCount, maxViolations, forced: false };
    }
    const fin = await finalizeIfExpired(tx, session, now);
    if (fin) return { status: fin.status, violationCount: fin.violationCount, maxViolations, forced: false };

    const type = input.type as ProctorEventType;
    const last = await tx.proctorEvent.findFirst({
      where: { sessionId, type, counted: true },
      orderBy: { serverTs: "desc" },
      select: { serverTs: true },
    });
    const decision = decideViolation(type, last ? last.serverTs.getTime() : null, now.getTime());
    await tx.proctorEvent.create({
      data: {
        sessionId,
        type,
        isViolation: decision.isViolation,
        counted: decision.counted,
        description: input.description ?? "",
        clientTs: input.clientTs ?? null,
        serverTs: now,
        ...(input.metadata ? { metadata: input.metadata as Prisma.InputJsonObject } : {}),
      },
    });

    let violationCount = session.violationCount;
    if (decision.counted) {
      violationCount += 1;
      if (reachedViolationLimit(violationCount, maxViolations)) {
        await tx.examSession.update({ where: { id: sessionId }, data: { violationCount } });
        const done = await finalizeSession(tx, session, "FLAGGED_DISQUALIFIED", "VIOLATION_LIMIT", now);
        await tx.proctorEvent.create({
          data: {
            sessionId,
            type: "FORCE_SUBMIT",
            isViolation: false,
            counted: false,
            serverTs: now,
            description: "Melebihi batas pelanggaran",
          },
        });
        return { status: done.status, violationCount, maxViolations, forced: true };
      }
    }

    let status: ExamStatus = session.status;
    if (suspendsExam(type)) status = "SUSPENDED";
    else if (type === "SCREEN_SHARE_RESUMED" && session.status === "SUSPENDED") status = "IN_PROGRESS";

    const data: Prisma.ExamSessionUpdateInput = {};
    if (decision.counted) data.violationCount = violationCount;
    if (status !== session.status) data.status = status;
    if (Object.keys(data).length > 0) await tx.examSession.update({ where: { id: sessionId }, data });
    return { status, violationCount, maxViolations, forced: false };
  });
}

/** Heartbeat: perbarui waktu & info klien, dan tutup bila timer lewat. */
export async function heartbeat(
  actor: SessionUser,
  sessionId: string,
  input: HeartbeatInput,
): Promise<{ status: ExamStatus; remainingMs: number; violationCount: number }> {
  assertPraktikan(actor);
  const now = new Date();
  return db.$transaction(async (tx) => {
    const session = await tx.examSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true, status: true, expiresAt: true, violationCount: true, questionOrder: true },
    });
    if (!session || session.userId !== actor.id) throw new ServiceError("NOT_FOUND", "Sesi tidak ditemukan.");
    const fin = await finalizeIfExpired(tx, session, now);
    const status = fin?.status ?? session.status;
    if (isActiveExam(status)) {
      await tx.examSession.update({
        where: { id: sessionId },
        data: {
          lastHeartbeatAt: now,
          ...(input && Object.keys(input).length > 0 ? { clientInfo: input as Prisma.InputJsonObject } : {}),
        },
      });
    }
    return {
      status,
      remainingMs: remainingMs(session.expiresAt, now),
      violationCount: fin?.violationCount ?? session.violationCount,
    };
  });
}
