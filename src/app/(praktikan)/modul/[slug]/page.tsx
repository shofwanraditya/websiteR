import { DownloadIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { moduleCode } from "@/components/modul/module-table";
import { ModuleStatusBadge } from "@/components/modul/status-badge";
import { PageHeader } from "@/components/page-header";
import { InfoList, Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { formatJakartaCompact } from "@/lib/datetime";
import { formatBytes } from "@/lib/format";
import { isLateWindowOpen } from "@/lib/module-status";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { activeAcademicPeriod, getPublishedModuleBySlug } from "@/server/services/module.service";

export const metadata: Metadata = { title: "Modul" };

export default async function ModuleDetailPage({ params }: PageProps<"/modul/[slug]">) {
  await requireRole(PRAKTIKAN_ROLES);
  const { slug } = await params;
  const m = await getPublishedModuleBySlug(slug);
  if (!m || m.academicPeriod !== activeAcademicPeriod()) notFound();
  const now = new Date();
  const code = moduleCode(m.orderNo);

  return (
    <>
      <PageHeader
        breadcrumb={[
          { label: "Beranda", href: "/dashboard" },
          { label: "Modul", href: "/modul" },
          { label: code },
        ]}
        title={m.title}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          {m.status === "BELUM_DIBUKA" ? (
            <Panel title="Deskripsi">
              <p className="text-muted-foreground text-sm">
                Modul ini belum dibuka. Deskripsi dan materi tersedia mulai{" "}
                <span className="font-mono text-xs">{formatJakartaCompact(m.openAt)}</span> WIB.
              </p>
            </Panel>
          ) : (
            <>
              <Panel title="Deskripsi">
                <p className="text-sm leading-relaxed whitespace-pre-line">{m.description || "—"}</p>
              </Panel>
              <Panel title="Materi">
                {m.materialFile ? (
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{m.materialFile.originalName}</p>
                      <p className="text-muted-foreground text-xs">PDF · {formatBytes(m.materialFile.sizeBytes)}</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <a href={`/api/files/${m.materialFile.id}`}>
                        <DownloadIcon /> Unduh
                      </a>
                    </Button>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">Materi belum diunggah.</p>
                )}
              </Panel>
            </>
          )}

          <Panel title="Pengumpulan Tugas Awal">
            <p className="text-muted-foreground text-sm">
              Form pengumpulan (PDF, maks. {m.taMaxSizeMb} MB) akan tersedia pada tahap berikutnya.
            </p>
          </Panel>
        </div>

        <Panel title="Informasi modul" className="self-start">
          <InfoList
            items={[
              { label: "Kode", value: <span className="font-mono text-xs">{code}</span> },
              { label: "Status", value: <ModuleStatusBadge status={m.status} /> },
              { label: "Dibuka", value: <span className="font-mono text-xs">{formatJakartaCompact(m.openAt)}</span> },
              {
                label: "Deadline",
                value: <span className="font-mono text-xs">{formatJakartaCompact(m.deadlineAt)}</span>,
              },
              {
                label: "Terlambat",
                value:
                  m.latePolicy === "ALLOW_LATE" && m.lateUntil ? (
                    <>
                      s.d. <span className="font-mono text-xs">{formatJakartaCompact(m.lateUntil)}</span>
                      {isLateWindowOpen(m, now) ? " (berlaku)" : ""}
                    </>
                  ) : (
                    "Tidak diterima"
                  ),
              },
              { label: "Format TA", value: "PDF" },
              { label: "Ukuran maks.", value: `${m.taMaxSizeMb} MB` },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
