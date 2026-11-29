"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { moduleIdSchema } from "@/lib/validation/module";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { assertSameOriginAction, OriginError } from "@/server/http/request";
import { ServiceError } from "@/server/services/errors";
import { submitTaPdf } from "@/server/services/submission.service";

export type UploadState = { error: string | null; nonce: number };

export async function submitTaAction(rawModuleId: string, prev: UploadState, fd: FormData): Promise<UploadState> {
  const fail = (error: string): UploadState => ({ error, nonce: prev.nonce + 1 });
  try {
    await assertSameOriginAction();
  } catch (err) {
    if (err instanceof OriginError) return fail("Permintaan ditolak. Muat ulang halaman lalu coba lagi.");
    throw err;
  }
  const user = await requireRole(PRAKTIKAN_ROLES);
  const moduleId = moduleIdSchema.safeParse(rawModuleId);
  if (!moduleId.success) return fail("Modul tidak valid.");

  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Pilih file PDF terlebih dahulu.");

  let slug: string;
  try {
    const saved = await submitTaPdf(user, moduleId.data, file);
    slug = saved.moduleSlug;
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.fieldErrors.file?.[0] ?? err.message);
    console.error("[ta.submit]", err);
    return fail("Terjadi kesalahan server. Coba lagi.");
  }
  revalidatePath("/dashboard");
  revalidatePath("/tugas-awal");
  revalidatePath(`/modul/${slug}`);
  redirect(`/modul/${slug}?terkirim=1`);
}
