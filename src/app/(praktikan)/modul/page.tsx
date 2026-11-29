import type { Metadata } from "next";

import { ModuleTable } from "@/components/modul/module-table";
import { PageHeader } from "@/components/page-header";
import { EmptyState, Panel } from "@/components/panel";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { activeAcademicPeriod, listPublishedModules } from "@/server/services/module.service";

export const metadata: Metadata = { title: "Modul" };

export default async function ModuleIndexPage() {
  await requireRole(PRAKTIKAN_ROLES);
  const period = activeAcademicPeriod();
  const modules = await listPublishedModules(period);
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Beranda", href: "/dashboard" }, { label: "Modul" }]}
        title="Modul praktikum"
        description={`Periode ${period}. Semua waktu dalam WIB.`}
      />
      <Panel bodyClassName="p-0">
        {modules.length === 0 ? (
          <div className="p-4">
            <EmptyState>Belum ada modul yang dipublikasikan.</EmptyState>
          </div>
        ) : (
          <ModuleTable modules={modules} />
        )}
      </Panel>
    </>
  );
}
