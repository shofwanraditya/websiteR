import { DownloadIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { moduleCode } from "@/components/modul/module-table";
import { PublishBadge } from "@/components/modul/status-badge";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { formatJakartaCompact } from "@/lib/datetime";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { listModulesForGrading } from "@/server/services/grading.service";

export const metadata: Metadata = { title: "Penilaian Tugas Awal" };

export default async function PenilaianTaListPage() {
  const user = await requireRole(STAFF_ROLES);
  const { period, enrolled, modules } = await listModulesForGrading(user);

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Asisten" }, { label: "Penilaian TA" }]}
        title="Penilaian Tugas Awal"
        description={`Periode ${period} · ${enrolled} praktikan terdaftar.`}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/penilaian-ta/export" prefetch={false}>
              <DownloadIcon /> Ekspor semua (CSV)
            </Link>
          </Button>
        }
      />

      {modules.length === 0 ? (
        <div className="bg-card text-muted-foreground rounded-md border px-4 py-10 text-center text-sm">
          Belum ada modul pada periode ini.
        </div>
      ) : (
        <div className="bg-card overflow-x-auto rounded-md border">
          <table className="table-flat min-w-[820px]">
            <thead>
              <tr>
                <th className="w-16">Kode</th>
                <th>Modul</th>
                <th>Deadline (WIB)</th>
                <th className="num">Terkumpul</th>
                <th className="num">Dinilai</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {modules.map((m) => (
                <tr key={m.id}>
                  <td className="font-mono text-xs">{moduleCode(m.orderNo)}</td>
                  <td>
                    <Link
                      href={`/admin/penilaian-ta/${m.id}`}
                      className="text-primary font-medium underline-offset-4 hover:underline"
                    >
                      {m.title}
                    </Link>
                    {!m.isPublished ? (
                      <span className="ml-2 align-middle">
                        <PublishBadge published={false} />
                      </span>
                    ) : null}
                  </td>
                  <td className="date">{formatJakartaCompact(m.deadlineAt)}</td>
                  <td className="num tabular-nums">
                    {m.submitted} dari {enrolled}
                    {m.late > 0 ? <span className="text-warning"> · {m.late} terlambat</span> : null}
                  </td>
                  <td className="num tabular-nums">
                    {m.graded}
                    {m.submitted > 0 ? (
                      <span className="text-muted-foreground"> / {m.submitted}</span>
                    ) : null}
                  </td>
                  <td>
                    <Link
                      href={`/admin/penilaian-ta/${m.id}`}
                      className="text-primary text-sm underline-offset-4 hover:underline"
                    >
                      Nilai →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
