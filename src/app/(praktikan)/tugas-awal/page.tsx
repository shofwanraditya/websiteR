import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { EmptyState, Panel } from "@/components/panel";
import { TaSummaryTable } from "@/components/ta/ta-summary-table";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { activeAcademicPeriod, listPublishedModules } from "@/server/services/module.service";
import { listMySubmissions } from "@/server/services/submission.service";

export const metadata: Metadata = { title: "Tugas Awal" };

export default async function TugasAwalPage() {
  const user = await requireRole(PRAKTIKAN_ROLES);
  const [modules, submissions] = await Promise.all([
    listPublishedModules(activeAcademicPeriod()),
    listMySubmissions(user),
  ]);
  const byModule = new Map(submissions.map((s) => [s.moduleId, s]));
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Beranda", href: "/dashboard" }, { label: "Tugas Awal" }]}
        title="Tugas Awal"
        description="Status pengumpulan Tugas Awal (PDF) per modul. Unggah dari halaman masing-masing modul."
      />
      <Panel bodyClassName="p-0">
        {modules.length === 0 ? (
          <div className="p-4">
            <EmptyState>Belum ada modul yang dipublikasikan.</EmptyState>
          </div>
        ) : (
          <TaSummaryTable rows={modules.map((m) => ({ module: m, submission: byModule.get(m.id) ?? null }))} />
        )}
      </Panel>
    </>
  );
}
