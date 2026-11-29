import type { Metadata } from "next";
import Link from "next/link";

import { moduleCode } from "@/components/modul/module-table";
import { PageHeader } from "@/components/page-header";
import { EmptyState, Panel } from "@/components/panel";
import { formatJakartaCompact } from "@/lib/datetime";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { activeAcademicPeriod, listPublishedModules } from "@/server/services/module.service";
import { listMySubmissions } from "@/server/services/submission.service";

export const metadata: Metadata = { title: "Nilai" };

export default async function NilaiPage() {
  const user = await requireRole(PRAKTIKAN_ROLES);
  const [modules, submissions] = await Promise.all([
    listPublishedModules(activeAcademicPeriod()),
    listMySubmissions(user),
  ]);
  const byModule = new Map(submissions.map((s) => [s.moduleId, s]));
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Beranda", href: "/dashboard" }, { label: "Nilai" }]}
        title="Nilai Tugas Awal"
        description="Nilai dan feedback dari asisten. Skala 0–100."
      />
      <Panel bodyClassName="p-0">
        {modules.length === 0 ? (
          <div className="p-4">
            <EmptyState>Belum ada modul yang dipublikasikan.</EmptyState>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-flat min-w-[720px]">
              <thead>
                <tr>
                  <th className="w-16">Kode</th>
                  <th>Modul</th>
                  <th className="num">Nilai</th>
                  <th>Feedback</th>
                  <th>Dinilai (WIB)</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((m) => {
                  const g = byModule.get(m.id)?.grade;
                  return (
                    <tr key={m.id}>
                      <td className="font-mono text-xs">{moduleCode(m.orderNo)}</td>
                      <td>
                        <Link href={`/modul/${m.slug}`} className="text-primary underline-offset-4 hover:underline">
                          {m.title}
                        </Link>
                      </td>
                      <td className="num font-medium">{g ? g.score : "—"}</td>
                      <td className="text-muted-foreground max-w-[360px] text-sm whitespace-pre-line">
                        {g?.feedback || "—"}
                      </td>
                      <td className="date">{g ? formatJakartaCompact(g.gradedAt) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
