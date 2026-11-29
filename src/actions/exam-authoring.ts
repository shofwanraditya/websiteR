"use server";

import { z } from "zod";

import {
  questionIdSchema,
  questionInputSchema,
  testConfigSchema,
  testIdSchema,
  testWindowsSchema,
} from "@/lib/validation/question";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import type { SessionUser } from "@/server/auth/session";
import { assertSameOriginAction, OriginError } from "@/server/http/request";
import { ServiceError } from "@/server/services/errors";
import {
  createQuestion,
  deleteQuestion,
  setQuestionActive,
  updateQuestion,
} from "@/server/services/question.service";
import { resetExamSession } from "@/server/services/monitoring.service";
import {
  deleteTest,
  replaceTestWindows,
  setTestPublished,
  upsertTest,
} from "@/server/services/test.service";

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

async function guard(): Promise<{ user: SessionUser } | { error: string }> {
  try {
    await assertSameOriginAction();
  } catch (err) {
    if (err instanceof OriginError) return { error: "Permintaan ditolak (origin tidak valid)." };
    throw err;
  }
  return { user: await requireRole(STAFF_ROLES) };
}

function mapError(err: unknown, log: string): ActionResult {
  if (err instanceof ServiceError) return { ok: false, error: err.message, fieldErrors: err.fieldErrors };
  console.error(log, err);
  return { ok: false, error: "Terjadi kesalahan server. Coba lagi." };
}

const moduleIdSchema = z.uuid();

export async function upsertTestAction(rawModuleId: string, raw: unknown): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!moduleIdSchema.safeParse(rawModuleId).success) return { ok: false, error: "Modul tidak valid." };
  const parsed = testConfigSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Periksa kembali isian konfigurasi.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  try {
    await upsertTest(g.user, rawModuleId, parsed.data);
  } catch (err) {
    return mapError(err, "[test.upsert]");
  }
  return { ok: true };
}

export async function replaceWindowsAction(rawTestId: string, raw: unknown): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!testIdSchema.safeParse(rawTestId).success) return { ok: false, error: "Tes tidak valid." };
  const parsed = testWindowsSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first ? `Jadwal shift: ${first.message}` : "Periksa kembali jadwal shift." };
  }
  try {
    await replaceTestWindows(g.user, rawTestId, parsed.data);
  } catch (err) {
    return mapError(err, "[test.windows]");
  }
  return { ok: true };
}

export async function setTestPublishedAction(rawTestId: string, publish: boolean): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!testIdSchema.safeParse(rawTestId).success) return { ok: false, error: "Tes tidak valid." };
  try {
    await setTestPublished(g.user, rawTestId, Boolean(publish));
  } catch (err) {
    return mapError(err, "[test.publish]");
  }
  return { ok: true };
}

export async function deleteTestAction(rawTestId: string): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!testIdSchema.safeParse(rawTestId).success) return { ok: false, error: "Tes tidak valid." };
  try {
    await deleteTest(g.user, rawTestId);
  } catch (err) {
    return mapError(err, "[test.delete]");
  }
  return { ok: true };
}

export async function createQuestionAction(rawTestId: string, raw: unknown): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!testIdSchema.safeParse(rawTestId).success) return { ok: false, error: "Tes tidak valid." };
  const parsed = questionInputSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Periksa kembali isian soal.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  try {
    await createQuestion(g.user, rawTestId, parsed.data);
  } catch (err) {
    return mapError(err, "[question.create]");
  }
  return { ok: true };
}

export async function updateQuestionAction(rawQuestionId: string, raw: unknown): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!questionIdSchema.safeParse(rawQuestionId).success) return { ok: false, error: "Soal tidak valid." };
  const parsed = questionInputSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Periksa kembali isian soal.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  try {
    await updateQuestion(g.user, rawQuestionId, parsed.data);
  } catch (err) {
    return mapError(err, "[question.update]");
  }
  return { ok: true };
}

export async function setQuestionActiveAction(rawQuestionId: string, active: boolean): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!questionIdSchema.safeParse(rawQuestionId).success) return { ok: false, error: "Soal tidak valid." };
  try {
    await setQuestionActive(g.user, rawQuestionId, Boolean(active));
  } catch (err) {
    return mapError(err, "[question.active]");
  }
  return { ok: true };
}

export async function deleteQuestionAction(rawQuestionId: string): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!questionIdSchema.safeParse(rawQuestionId).success) return { ok: false, error: "Soal tidak valid." };
  try {
    await deleteQuestion(g.user, rawQuestionId);
  } catch (err) {
    return mapError(err, "[question.delete]");
  }
  return { ok: true };
}

export async function resetExamSessionAction(rawSessionId: string): Promise<ActionResult> {
  const g = await guard();
  if ("error" in g) return { ok: false, error: g.error };
  if (!z.uuid().safeParse(rawSessionId).success) return { ok: false, error: "Sesi tidak valid." };
  try {
    await resetExamSession(g.user, rawSessionId);
  } catch (err) {
    return mapError(err, "[exam.reset]");
  }
  return { ok: true };
}
