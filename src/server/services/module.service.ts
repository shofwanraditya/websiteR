import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { computeModuleStatus, isMaterialVisible } from "@/lib/module-status";
import type { ModuleInput } from "@/lib/validation/module";
import { db } from "@/server/db";

import { writeAuditLog } from "./audit.service";
import { ServiceError, uniqueViolationTargets } from "./errors";
import { discardBlob, storeMaterialPdf, type StoredBlob } from "./file.service";

const ENTITY = "module";

const moduleWithMaterial = {
  materialFile: { select: { id: true, originalName: true, sizeBytes: true } },
} satisfies Prisma.ModuleInclude;

/** Periode akademik aktif (dipakai dashboard praktikan). */
export function activeAcademicPeriod(): string {
  return process.env.ACTIVE_ACADEMIC_PERIOD ?? "2026/2027-1";
}

// ───────────────────────── Query asisten ─────────────────────────

export async function listModulesForStaff() {
  const modules = await db.module.findMany({
    orderBy: [{ academicPeriod: "desc" }, { orderNo: "asc" }],
    include: { ...moduleWithMaterial, _count: { select: { submissions: true } } },
  });
  const now = new Date();
  return modules.map((m) => ({ ...m, status: computeModuleStatus(m, now) }));
}

export async function getModuleForStaff(id: string) {
  return db.module.findUnique({
    where: { id },
    include: { ...moduleWithMaterial, _count: { select: { submissions: true } } },
  });
}

// ───────────────────────── Query praktikan ─────────────────────────

export async function listPublishedModules(academicPeriod: string) {
  const modules = await db.module.findMany({
    where: { isPublished: true, academicPeriod },
    orderBy: { orderNo: "asc" },
    select: {
      id: true,
      orderNo: true,
      slug: true,
      title: true,
      openAt: true,
      deadlineAt: true,
      latePolicy: true,
      lateUntil: true,
    },
  });
  const now = new Date();
  return modules.map((m) => ({ ...m, status: computeModuleStatus(m, now) }));
}

export async function getPublishedModuleBySlug(slug: string) {
  const m = await db.module.findFirst({
    where: { slug, isPublished: true },
    include: moduleWithMaterial,
  });
  if (!m) return null;
  const now = new Date();
  const materialVisible = isMaterialVisible(m, now);
  return {
    ...m,
    status: computeModuleStatus(m, now),
    // Materi disembunyikan sebelum modul dibuka.
    materialFile: materialVisible ? m.materialFile : null,
  };
}

// ───────────────────────── Mutasi asisten ─────────────────────────

async function assertUnique(input: ModuleInput, excludeId?: string) {
  const [slugTaken, orderTaken] = await Promise.all([
    db.module.findFirst({
      where: { slug: input.slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
      select: { id: true },
    }),
    db.module.findFirst({
      where: {
        academicPeriod: input.academicPeriod,
        orderNo: input.orderNo,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    }),
  ]);
  const fieldErrors: Record<string, string[]> = {};
  if (slugTaken) fieldErrors.slug = ["Slug sudah dipakai modul lain"];
  if (orderTaken) fieldErrors.orderNo = ["Nomor urut sudah dipakai pada periode ini"];
  if (Object.keys(fieldErrors).length) {
    throw new ServiceError("CONFLICT", "Data bentrok dengan modul lain", fieldErrors);
  }
}

function mapUniqueError(err: unknown): never {
  const targets = uniqueViolationTargets(err);
  if (targets) {
    throw new ServiceError("CONFLICT", "Slug atau nomor urut sudah dipakai", {
      ...(targets.some((t) => t.includes("slug")) ? { slug: ["Slug sudah dipakai"] } : {}),
      ...(targets.some((t) => t.includes("order")) ? { orderNo: ["Nomor urut sudah dipakai"] } : {}),
    });
  }
  throw err;
}

function moduleData(input: ModuleInput) {
  return {
    orderNo: input.orderNo,
    slug: input.slug,
    title: input.title,
    description: input.description,
    openAt: input.openAt,
    deadlineAt: input.deadlineAt,
    latePolicy: input.latePolicy,
    lateUntil: input.lateUntil,
    taAllowFile: input.taAllowFile,
    taAllowGithub: input.taAllowGithub,
    taMaxSizeMb: input.taMaxSizeMb,
    isPublished: input.isPublished,
    academicPeriod: input.academicPeriod,
  } satisfies Prisma.ModuleUncheckedUpdateInput;
}

export async function createModule(
  actorId: string,
  input: ModuleInput,
  material: File | null,
) {
  await assertUnique(input);
  const blob: StoredBlob | null = material ? await storeMaterialPdf(material) : null;
  try {
    return await db.$transaction(async (tx) => {
      const file = blob
        ? await tx.file.create({ data: { ...blob, uploadedBy: actorId } })
        : null;
      const created = await tx.module.create({
        data: { ...moduleData(input), materialFileId: file?.id ?? null },
      });
      await writeAuditLog(tx, {
        actorId,
        action: "module.create",
        entity: ENTITY,
        entityId: created.id,
        after: created,
      });
      return created;
    });
  } catch (err) {
    if (blob) await discardBlob(blob.storageKey);
    mapUniqueError(err);
  }
}

export async function updateModule(
  actorId: string,
  id: string,
  input: ModuleInput,
  opts: { material: File | null; removeMaterial: boolean },
) {
  const existing = await db.module.findUnique({
    where: { id },
    include: { materialFile: { select: { id: true, storageKey: true } } },
  });
  if (!existing) throw new ServiceError("NOT_FOUND", "Modul tidak ditemukan");
  await assertUnique(input, id);

  const blob: StoredBlob | null = opts.material ? await storeMaterialPdf(opts.material) : null;
  const replacingOld = !!existing.materialFile && (blob !== null || opts.removeMaterial);

  let updated;
  try {
    updated = await db.$transaction(async (tx) => {
      let materialFileId: string | null = existing.materialFileId;
      if (blob) {
        const file = await tx.file.create({ data: { ...blob, uploadedBy: actorId } });
        materialFileId = file.id;
      } else if (opts.removeMaterial) {
        materialFileId = null;
      }
      const row = await tx.module.update({
        where: { id },
        data: { ...moduleData(input), materialFileId },
      });
      if (replacingOld && existing.materialFile) {
        await tx.file.delete({ where: { id: existing.materialFile.id } });
      }
      const { materialFile: _mf, ...before } = existing;
      void _mf;
      await writeAuditLog(tx, {
        actorId,
        action: "module.update",
        entity: ENTITY,
        entityId: id,
        before,
        after: row,
      });
      return row;
    });
  } catch (err) {
    if (blob) await discardBlob(blob.storageKey);
    mapUniqueError(err);
  }
  // Hapus objek lama setelah transaksi berhasil.
  if (replacingOld && existing.materialFile) await discardBlob(existing.materialFile.storageKey);
  return updated;
}

export async function setModulePublished(actorId: string, id: string, isPublished: boolean) {
  return db.$transaction(async (tx) => {
    const before = await tx.module.findUnique({ where: { id } });
    if (!before) throw new ServiceError("NOT_FOUND", "Modul tidak ditemukan");
    const after = await tx.module.update({ where: { id }, data: { isPublished } });
    await writeAuditLog(tx, {
      actorId,
      action: isPublished ? "module.publish" : "module.unpublish",
      entity: ENTITY,
      entityId: id,
      before: { isPublished: before.isPublished },
      after: { isPublished: after.isPublished },
    });
    return after;
  });
}

export async function deleteModule(actorId: string, id: string) {
  const result = await db.$transaction(async (tx) => {
    // Kunci baris agar tidak ada pengumpulan baru di tengah penghapusan.
    await tx.$queryRaw`SELECT id FROM modules WHERE id = ${id}::uuid FOR UPDATE`;
    const existing = await tx.module.findUnique({
      where: { id },
      include: {
        materialFile: { select: { id: true, storageKey: true } },
        _count: { select: { submissions: true } },
        test: { select: { id: true } },
      },
    });
    if (!existing) throw new ServiceError("NOT_FOUND", "Modul tidak ditemukan");
    if (existing._count.submissions > 0) {
      throw new ServiceError(
        "CONFLICT",
        `Modul sudah memiliki ${existing._count.submissions} pengumpulan TA sehingga tidak dapat dihapus. Batalkan publikasi saja.`,
      );
    }
    if (existing.test) {
      throw new ServiceError(
        "CONFLICT",
        "Modul sudah memiliki tes. Hapus tes terlebih dahulu atau batalkan publikasi modul.",
      );
    }
    await tx.module.delete({ where: { id } });
    if (existing.materialFile) {
      await tx.file.delete({ where: { id: existing.materialFile.id } });
    }
    const { materialFile, _count, test, ...before } = existing;
    void _count;
    void test;
    await writeAuditLog(tx, {
      actorId,
      action: "module.delete",
      entity: ENTITY,
      entityId: id,
      before,
    });
    return { storageKey: materialFile?.storageKey ?? null };
  });
  if (result.storageKey) await discardBlob(result.storageKey);
}
