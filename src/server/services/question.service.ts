import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { QuestionInput } from "@/lib/validation/question";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

import { writeAuditLog } from "./audit.service";
import { ServiceError } from "./errors";

const ENTITY = "question";

function assertStaff(actor: SessionUser) {
  if (actor.role !== "ASISTEN" && actor.role !== "ADMIN") {
    throw new ServiceError("FORBIDDEN", "Hanya asisten yang dapat mengelola soal.");
  }
}

type Tx = Prisma.TransactionClient;

async function nextOrderNo(tx: Tx, testId: string): Promise<number> {
  const agg = await tx.question.aggregate({ where: { testId }, _max: { orderNo: true } });
  return (agg._max.orderNo ?? 0) + 1;
}

// ───────────────────────── Query ─────────────────────────

/** Semua soal sebuah tes (aktif & nonaktif) untuk editor bank soal. */
export async function listQuestionsForStaff(actor: SessionUser, testId: string) {
  assertStaff(actor);
  const test = await db.test.findUnique({
    where: { id: testId },
    select: {
      id: true,
      title: true,
      isPublished: true,
      module: { select: { id: true, orderNo: true, title: true } },
    },
  });
  if (!test) return null;
  const questions = await db.question.findMany({
    where: { testId },
    orderBy: { orderNo: "asc" },
    select: {
      id: true,
      type: true,
      prompt: true,
      codeSnippet: true,
      codeLanguage: true,
      points: true,
      orderNo: true,
      isActive: true,
      options: { orderBy: { orderNo: "asc" }, select: { id: true, text: true, isCorrect: true } },
      key: { select: { acceptedAnswers: true, matchMode: true } },
      _count: { select: { answers: true } },
    },
  });
  return { test, questions };
}

// ───────────────────────── Mutasi ─────────────────────────

/** Tulis opsi (MCQ) atau kunci (SHORT/CODE) untuk sebuah soal. */
async function writeAnswerShape(tx: Tx, questionId: string, input: QuestionInput) {
  if (input.type === "MCQ") {
    await tx.questionOption.createMany({
      data: input.options.map((o, i) => ({ questionId, text: o.text, isCorrect: o.isCorrect, orderNo: i + 1 })),
    });
  } else {
    await tx.questionKey.create({
      data: { questionId, acceptedAnswers: input.acceptedAnswers, matchMode: input.matchMode },
    });
  }
}

function questionData(input: QuestionInput) {
  return {
    type: input.type,
    prompt: input.prompt,
    points: input.points,
    codeSnippet: input.type === "CODE" ? input.codeSnippet : null,
    codeLanguage: input.type === "CODE" ? input.codeLanguage : null,
  };
}

export async function createQuestion(actor: SessionUser, testId: string, input: QuestionInput) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    const test = await tx.test.findUnique({ where: { id: testId }, select: { id: true } });
    if (!test) throw new ServiceError("NOT_FOUND", "Tes tidak ditemukan.");
    const q = await tx.question.create({
      data: { ...questionData(input), testId, orderNo: await nextOrderNo(tx, testId) },
    });
    await writeAnswerShape(tx, q.id, input);
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: "question.create",
      entity: ENTITY,
      entityId: q.id,
      after: { testId, type: input.type, points: input.points },
    });
    return q;
  });
}

/** Perbarui soal: ganti seluruh opsi/kunci. Jawaban lama yang merujuk opsi
 *  akan di-SetNull oleh FK; disarankan tidak mengedit soal setelah ada sesi. */
export async function updateQuestion(actor: SessionUser, questionId: string, input: QuestionInput) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    const existing = await tx.question.findUnique({
      where: { id: questionId },
      select: { id: true, testId: true, type: true, points: true },
    });
    if (!existing) throw new ServiceError("NOT_FOUND", "Soal tidak ditemukan.");
    await tx.questionOption.deleteMany({ where: { questionId } });
    await tx.questionKey.deleteMany({ where: { questionId } });
    const q = await tx.question.update({ where: { id: questionId }, data: questionData(input) });
    await writeAnswerShape(tx, questionId, input);
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: "question.update",
      entity: ENTITY,
      entityId: questionId,
      before: { type: existing.type, points: existing.points },
      after: { type: input.type, points: input.points },
    });
    return q;
  });
}

export async function setQuestionActive(actor: SessionUser, questionId: string, active: boolean) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    const before = await tx.question.findUnique({ where: { id: questionId }, select: { isActive: true } });
    if (!before) throw new ServiceError("NOT_FOUND", "Soal tidak ditemukan.");
    const q = await tx.question.update({ where: { id: questionId }, data: { isActive: active } });
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: active ? "question.activate" : "question.deactivate",
      entity: ENTITY,
      entityId: questionId,
      before: { isActive: before.isActive },
      after: { isActive: q.isActive },
    });
    return q;
  });
}

/** Hapus soal. Bila sudah pernah dijawab, nonaktifkan saja (jaga integritas nilai). */
export async function deleteQuestion(actor: SessionUser, questionId: string) {
  assertStaff(actor);
  return db.$transaction(async (tx) => {
    const q = await tx.question.findUnique({
      where: { id: questionId },
      select: { id: true, testId: true, type: true, _count: { select: { answers: true } } },
    });
    if (!q) throw new ServiceError("NOT_FOUND", "Soal tidak ditemukan.");
    if (q._count.answers > 0) {
      throw new ServiceError(
        "CONFLICT",
        "Soal sudah pernah dijawab praktikan sehingga tidak dapat dihapus. Nonaktifkan soal saja.",
      );
    }
    await tx.question.delete({ where: { id: questionId } }); // opsi & kunci ikut cascade
    await writeAuditLog(tx, {
      actorId: actor.id,
      action: "question.delete",
      entity: ENTITY,
      entityId: questionId,
      before: { testId: q.testId, type: q.type },
    });
    return { testId: q.testId };
  });
}
