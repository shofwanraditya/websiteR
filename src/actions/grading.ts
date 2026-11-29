"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { gradeInputSchema } from "@/lib/validation/grade";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { assertSameOriginAction, OriginError } from "@/server/http/request";
import { ServiceError } from "@/server/services/errors";
import { gradeSubmission, resetSubmission } from "@/server/services/grading.service";

export type GradeFormState = {
  error: string | null;
  fieldErrors: Partial<Record<"score" | "feedback", string[]>>;
  values: { score: string; feedback: string } | null;
  nonce: number;
};

const idSchema = z.uuid();

async function guard() {
  try {
    await assertSameOriginAction();
  } catch (err) {
    if (err instanceof OriginError) return null;
    throw err;
  }
  return requireRole(STAFF_ROLES);
}

export async function gradeAction(
  rawModuleId: string,
  rawSubmissionId: string,
  prev: GradeFormState,
  fd: FormData,
): Promise<GradeFormState> {
  const values = { score: String(fd.get("score") ?? ""), feedback: String(fd.get("feedback") ?? "") };
  const fail = (error: string, fieldErrors: GradeFormState["fieldErrors"] = {}): GradeFormState => ({
    error,
    fieldErrors,
    values,
    nonce: prev.nonce + 1,
  });
  const user = await guard();
  if (!user) return fail("Permintaan ditolak (origin tidak valid).");
  const moduleId = idSchema.safeParse(rawModuleId);
  const submissionId = idSchema.safeParse(rawSubmissionId);
  if (!moduleId.success || !submissionId.success) return fail("Pengumpulan tidak valid.");

  const parsed = gradeInputSchema.safeParse({
    score: fd.get("score"),
    feedback: fd.get("feedback") ?? "",
    revision: fd.get("revision"),
  });
  if (!parsed.success) {
    const fe = z.flattenError(parsed.error).fieldErrors;
    return fail("Periksa kembali isian nilai.", { score: fe.score, feedback: fe.feedback });
  }
  try {
    await gradeSubmission(user, submissionId.data, parsed.data);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.message);
    console.error("[ta.grade]", err);
    return fail("Terjadi kesalahan server. Coba lagi.");
  }
  revalidatePath(`/admin/penilaian-ta/${moduleId.data}`);
  redirect(`/admin/penilaian-ta/${moduleId.data}/${submissionId.data}?tersimpan=1`);
}

export type ResetState = { error: string | null };

export async function resetSubmissionAction(
  rawModuleId: string,
  rawSubmissionId: string,
  _prev: ResetState,
  _fd: FormData,
): Promise<ResetState> {
  const user = await guard();
  if (!user) return { error: "Permintaan ditolak (origin tidak valid)." };
  const moduleId = idSchema.safeParse(rawModuleId);
  const submissionId = idSchema.safeParse(rawSubmissionId);
  if (!moduleId.success || !submissionId.success) return { error: "Pengumpulan tidak valid." };
  try {
    await resetSubmission(user, submissionId.data);
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    console.error("[ta.reset]", err);
    return { error: "Terjadi kesalahan server. Coba lagi." };
  }
  revalidatePath(`/admin/penilaian-ta/${moduleId.data}`);
  redirect(`/admin/penilaian-ta/${moduleId.data}?direset=1`);
}
