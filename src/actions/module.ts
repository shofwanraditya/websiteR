"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  moduleFormDataToRaw,
  moduleIdSchema,
  moduleInputSchema,
} from "@/lib/validation/module";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { assertSameOriginAction, OriginError } from "@/server/http/request";
import { ServiceError } from "@/server/services/errors";
import {
  createModule,
  deleteModule,
  setModulePublished,
  updateModule,
} from "@/server/services/module.service";

import type { ModuleFormState, ModuleFormValues } from "./module-types";

function fileFromForm(fd: FormData, key: string): File | null {
  const v = fd.get(key);
  if (v instanceof File && v.size > 0) return v;
  return null;
}

function valuesFromForm(fd: FormData): ModuleFormValues {
  const raw = moduleFormDataToRaw(fd);
  return {
    orderNo: raw.orderNo ?? "",
    slug: raw.slug ?? "",
    title: raw.title ?? "",
    description: raw.description ?? "",
    openAt: raw.openAt ?? "",
    deadlineAt: raw.deadlineAt ?? "",
    latePolicy: raw.latePolicy === "ALLOW_LATE" ? "ALLOW_LATE" : "LOCK",
    lateUntil: raw.lateUntil ?? "",
    taAllowFile: raw.taAllowFile,
    taAllowGithub: raw.taAllowGithub,
    taMaxSizeMb: raw.taMaxSizeMb ?? "",
    isPublished: raw.isPublished,
    academicPeriod: raw.academicPeriod ?? "",
  };
}

function errorState(
  prev: ModuleFormState,
  values: ModuleFormValues,
  message: string,
  fieldErrors: ModuleFormState["fieldErrors"] = {},
): ModuleFormState {
  return { message, fieldErrors, values, nonce: prev.nonce + 1 };
}

async function guard(): Promise<{ actorId: string } | { error: string }> {
  try {
    await assertSameOriginAction();
  } catch (err) {
    if (err instanceof OriginError) return { error: "Permintaan ditolak (origin tidak valid)." };
    throw err;
  }
  const user = await requireRole(STAFF_ROLES);
  return { actorId: user.id };
}

async function saveModule(
  mode: { kind: "create" } | { kind: "update"; id: string },
  prev: ModuleFormState,
  fd: FormData,
): Promise<ModuleFormState> {
  const g = await guard();
  const values = valuesFromForm(fd);
  if ("error" in g) return errorState(prev, values, g.error);

  const parsed = moduleInputSchema.safeParse(moduleFormDataToRaw(fd));
  if (!parsed.success) {
    return errorState(
      prev,
      values,
      "Periksa kembali isian yang ditandai.",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const material = fileFromForm(fd, "material");
  let id: string;
  try {
    if (mode.kind === "create") {
      const created = await createModule(g.actorId, parsed.data, material);
      id = created.id;
    } else {
      await updateModule(g.actorId, mode.id, parsed.data, {
        material,
        removeMaterial: fd.get("removeMaterial") === "on",
      });
      id = mode.id;
    }
  } catch (err) {
    if (err instanceof ServiceError) return errorState(prev, values, err.message, err.fieldErrors);
    console.error("[module.save]", err);
    return errorState(prev, values, "Terjadi kesalahan server. Coba lagi.");
  }

  revalidatePath("/admin/modul");
  revalidatePath("/dashboard");
  redirect(`/admin/modul/${id}?saved=1`);
}

export async function createModuleAction(prev: ModuleFormState, fd: FormData) {
  return saveModule({ kind: "create" }, prev, fd);
}

export async function updateModuleAction(rawId: string, prev: ModuleFormState, fd: FormData) {
  const id = moduleIdSchema.safeParse(rawId);
  if (!id.success) return errorState(prev, valuesFromForm(fd), "ID modul tidak valid.");
  return saveModule({ kind: "update", id: id.data }, prev, fd);
}

export type SimpleActionState = { error: string | null };

export async function deleteModuleAction(
  rawId: string,
  _prev: SimpleActionState,
  _fd: FormData,
): Promise<SimpleActionState> {
  const g = await guard();
  if ("error" in g) return { error: g.error };
  const id = moduleIdSchema.safeParse(rawId);
  if (!id.success) return { error: "ID modul tidak valid." };
  try {
    await deleteModule(g.actorId, id.data);
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    console.error("[module.delete]", err);
    return { error: "Terjadi kesalahan server. Coba lagi." };
  }
  revalidatePath("/admin/modul");
  revalidatePath("/dashboard");
  redirect("/admin/modul?deleted=1");
}

export async function setPublishedAction(
  rawId: string,
  publish: boolean,
  _prev: SimpleActionState,
  _fd: FormData,
): Promise<SimpleActionState> {
  const g = await guard();
  if ("error" in g) return { error: g.error };
  const id = moduleIdSchema.safeParse(rawId);
  if (!id.success || typeof publish !== "boolean") return { error: "Permintaan tidak valid." };
  try {
    await setModulePublished(g.actorId, id.data, publish);
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    console.error("[module.publish]", err);
    return { error: "Terjadi kesalahan server. Coba lagi." };
  }
  revalidatePath("/admin/modul");
  revalidatePath("/dashboard");
  // Pola Post/Redirect/Get: halaman edit dirender ulang dengan status terbaru.
  redirect(`/admin/modul/${id.data}?${publish ? "published" : "unpublished"}=1`);
}
