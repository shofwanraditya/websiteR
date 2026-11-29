"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { assertSameOriginAction, OriginError } from "@/server/http/request";
import { ServiceError } from "@/server/services/errors";
import { startOrResumeSession } from "@/server/services/exam.service";

const idSchema = z.uuid();

export type StartExamState = { error: string | null };

/** Mulai / lanjutkan sesi, lalu arahkan ke halaman pengerjaan. */
export async function startExamAction(
  rawTestId: string,
  _prev: StartExamState,
  _fd: FormData,
): Promise<StartExamState> {
  try {
    await assertSameOriginAction();
  } catch (err) {
    if (err instanceof OriginError) return { error: "Permintaan ditolak (origin tidak valid)." };
    throw err;
  }
  const user = await requireRole(PRAKTIKAN_ROLES);
  const testId = idSchema.safeParse(rawTestId);
  if (!testId.success) return { error: "Tes tidak valid." };
  let sessionId: string;
  try {
    ({ sessionId } = await startOrResumeSession(user, testId.data));
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    console.error("[exam.start]", err);
    return { error: "Terjadi kesalahan server. Coba lagi." };
  }
  redirect(`/tes-awal/${sessionId}`);
}
