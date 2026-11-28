import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { updateModuleAction } from "@/actions/module";
import type { ModuleFormValues } from "@/actions/module-types";
import { ModuleDangerZone } from "@/components/modul/module-danger-zone";
import { ModuleForm } from "@/components/modul/module-form";
import { ModuleStatusBadge, PublishBadge } from "@/components/modul/status-badge";
import { PageHeader } from "@/components/page-header";
import { utcToJakartaLocalInput } from "@/lib/datetime";
import { computeModuleStatus } from "@/lib/module-status";
import { moduleIdSchema } from "@/lib/validation/module";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { getModuleForStaff } from "@/server/services/module.service";

export const metadata: Metadata = { title: "Edit modul" };

export default async function EditModulePage({ params, searchParams }: PageProps<"/admin/modul/[id]">) {
  await requireRole(STAFF_ROLES);
  const { id } = await params;
  const sp = await searchParams;
  if (!moduleIdSchema.safeParse(id).success) notFound();
  const m = await getModuleForStaff(id);
  if (!m) notFound();

  const defaults: ModuleFormValues = {
    orderNo: String(m.orderNo),
    slug: m.slug,
    title: m.title,
    description: m.description,
    openAt: utcToJakartaLocalInput(m.openAt),
    deadlineAt: utcToJakartaLocalInput(m.deadlineAt),
    latePolicy: m.latePolicy,
    lateUntil: m.lateUntil ? utcToJakartaLocalInput(m.lateUntil) : "",
    taAllowFile: m.taAllowFile,
    taAllowGithub: m.taAllowGithub,
    taMaxSizeMb: String(m.taMaxSizeMb),
    isPublished: m.isPublished,
    academicPeriod: m.academicPeriod,
  };

  return (
    <>
      <Link
        href="/admin/modul"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeftIcon className="size-4" /> Semua modul
      </Link>
      <PageHeader
        eyebrow={`Asisten · Modul ${String(m.orderNo).padStart(2, "0")}`}
        title={m.title}
        description={
          <span className="inline-flex flex-wrap gap-1.5">
            <PublishBadge published={m.isPublished} />
            <ModuleStatusBadge status={computeModuleStatus(m)} />
          </span>
        }
      />
      {sp.saved || sp.published || sp.unpublished ? (
        <p role="status" className="bg-signal-soft text-signal mb-6 rounded-md px-3 py-2 text-sm">
          {sp.published
            ? "Modul diterbitkan."
            : sp.unpublished
              ? "Publikasi modul dibatalkan."
              : "Perubahan tersimpan."}
        </p>
      ) : null}
      <div className="space-y-10">
        <ModuleForm
          action={updateModuleAction.bind(null, m.id)}
          defaults={defaults}
          currentMaterial={m.materialFile}
          submitLabel="Simpan perubahan"
        />
        <ModuleDangerZone
          moduleId={m.id}
          title={m.title}
          isPublished={m.isPublished}
          submissionCount={m._count.submissions}
        />
      </div>
    </>
  );
}
