import type { Metadata } from "next";

import { createModuleAction } from "@/actions/module";
import type { ModuleFormValues } from "@/actions/module-types";
import { ModuleForm } from "@/components/modul/module-form";
import { PageHeader } from "@/components/page-header";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { activeAcademicPeriod } from "@/server/services/module.service";

export const metadata: Metadata = { title: "Modul baru" };

export default async function NewModulePage() {
  await requireRole(STAFF_ROLES);
  const defaults: ModuleFormValues = {
    orderNo: "",
    slug: "",
    title: "",
    description: "",
    openAt: "",
    deadlineAt: "",
    latePolicy: "LOCK",
    lateUntil: "",
    taAllowFile: true,
    taAllowGithub: false,
    taMaxSizeMb: "20",
    isPublished: false,
    academicPeriod: activeAcademicPeriod(),
  };
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Kelola Modul", href: "/admin/modul" }, { label: "Modul baru" }]}
        title="Modul baru"
      />
      <ModuleForm action={createModuleAction} defaults={defaults} submitLabel="Simpan modul" />
    </>
  );
}
