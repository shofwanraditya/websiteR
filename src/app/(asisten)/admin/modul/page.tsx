import { PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ModuleStatusBadge, PublishBadge } from "@/components/modul/status-badge";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { formatJakartaCompact } from "@/lib/datetime";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { listModulesForStaff } from "@/server/services/module.service";

export const metadata: Metadata = { title: "Kelola modul" };

export default async function AdminModuleListPage({ searchParams }: PageProps<"/admin/modul">) {
  await requireRole(STAFF_ROLES);
  const sp = await searchParams;
  const modules = await listModulesForStaff();

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Asisten" }, { label: "Kelola Modul" }]}
        title="Kelola Modul"
        description="Atur jadwal, materi, dan publikasi modul praktikum."
        actions={
          <Button asChild>
            <Link href="/admin/modul/baru">
              <PlusIcon /> Modul baru
            </Link>
          </Button>
        }
      />

      {sp.deleted ? (
        <p role="status" className="bg-success-soft text-success border-success/25 mb-4 rounded-md border px-3 py-2 text-sm">
          Modul berhasil dihapus.
        </p>
      ) : null}

      {modules.length === 0 ? (
        <div className="bg-card text-muted-foreground rounded-md border px-4 py-10 text-center text-sm">
          Belum ada modul. Buat modul pertama.
        </div>
      ) : (
        <div className="bg-card overflow-x-auto rounded-md border">
          <table className="table-flat min-w-[860px]">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Judul</th>
                <th>Dibuka (WIB)</th>
                <th>Deadline (WIB)</th>
                <th>Status</th>
                <th className="num">Pengumpulan TA</th>
              </tr>
            </thead>
            <tbody>
              {modules.map((m) => (
                <tr key={m.id}>
                  <td className="font-mono text-xs">M{String(m.orderNo).padStart(2, "0")}</td>
                  <td>
                    <Link href={`/admin/modul/${m.id}`} className="text-primary font-medium underline-offset-4 hover:underline">
                      {m.title}
                    </Link>
                    <div className="text-muted-foreground mt-0.5 text-xs">
                      Periode {m.academicPeriod}
                      {m.materialFile ? " · materi PDF tersedia" : " · materi belum diunggah"}
                    </div>
                  </td>
                  <td className="date">{formatJakartaCompact(m.openAt)}</td>
                  <td className="date">{formatJakartaCompact(m.deadlineAt)}</td>
                  <td>
                    <div className="flex flex-wrap gap-1.5">
                      <PublishBadge published={m.isPublished} />
                      <ModuleStatusBadge status={m.status} />
                    </div>
                  </td>
                  <td className="num">{m._count.submissions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
