import { FileTextIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ModuleStatusBadge, PublishBadge } from "@/components/modul/status-badge";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { formatJakarta } from "@/lib/datetime";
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
        eyebrow="Asisten"
        title="Kelola modul"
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
        <p role="status" className="bg-signal-soft text-signal mb-4 rounded-md px-3 py-2 text-sm">
          Modul berhasil dihapus.
        </p>
      ) : null}

      {modules.length === 0 ? (
        <div className="text-muted-foreground rounded-xl border border-dashed px-4 py-12 text-center text-sm">
          Belum ada modul. Buat modul pertama.
        </div>
      ) : (
        <div className="bg-card overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-muted-foreground border-b text-left font-mono text-[11px] tracking-wide uppercase">
              <tr>
                <th className="px-4 py-2.5 font-medium">No</th>
                <th className="px-4 py-2.5 font-medium">Modul</th>
                <th className="px-4 py-2.5 font-medium">Buka → Deadline (WIB)</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">TA</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {modules.map((m) => (
                <tr key={m.id} className="hover:bg-accent/50">
                  <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                    {String(m.orderNo).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/modul/${m.id}`} className="font-medium underline-offset-4 hover:underline">
                      {m.title}
                    </Link>
                    <div className="text-muted-foreground flex items-center gap-2 font-mono text-[11px]">
                      <span>{m.slug}</span>
                      <span>· {m.academicPeriod}</span>
                      {m.materialFile ? (
                        <FileTextIcon className="text-signal size-3" aria-label="Ada materi" />
                      ) : null}
                    </div>
                  </td>
                  <td className="text-muted-foreground px-4 py-3 font-mono text-[11px]">
                    <div>{formatJakarta(m.openAt)}</div>
                    <div>{formatJakarta(m.deadlineAt)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <PublishBadge published={m.isPublished} />
                      <ModuleStatusBadge status={m.status} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs">{m._count.submissions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
