import { ArrowLeftIcon, DownloadIcon, FileTextIcon, UploadIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ModuleStatusBadge } from "@/components/modul/status-badge";
import { Button } from "@/components/ui/button";
import { formatJakarta } from "@/lib/datetime";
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

  const taMethods = [m.taAllowFile ? "unggah file" : null, m.taAllowGithub ? "tautan GitHub" : null]
    .filter(Boolean)
    .join(" atau ");

  return (
    <article className="mx-auto max-w-3xl">
      <Link
        href="/dashboard"
        className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeftIcon className="size-4" /> Dashboard
      </Link>

      <header className="mb-8 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-signal font-mono text-xs">
            MODUL {String(m.orderNo).padStart(2, "0")}
          </span>
          <ModuleStatusBadge status={m.status} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{m.title}</h1>
        <dl className="text-muted-foreground grid gap-1 font-mono text-xs sm:grid-cols-2">
          <div>
            <dt className="inline">Dibuka: </dt>
            <dd className="inline">{formatJakarta(m.openAt)}</dd>
          </div>
          <div>
            <dt className="inline">Deadline: </dt>
            <dd className="inline">{formatJakarta(m.deadlineAt)}</dd>
          </div>
          {m.latePolicy === "ALLOW_LATE" && m.lateUntil ? (
            <div className="sm:col-span-2">
              <dt className="inline">Terlambat diterima s.d.: </dt>
              <dd className="inline">
                {formatJakarta(m.lateUntil)}
                {isLateWindowOpen(m, now) ? " (sedang berlaku)" : ""}
              </dd>
            </div>
          ) : null}
        </dl>
      </header>

      {m.status === "BELUM_DIBUKA" ? (
        <div className="text-muted-foreground mb-8 rounded-xl border border-dashed px-4 py-6 text-sm">
          Modul ini belum dibuka. Deskripsi dan materi tersedia mulai {formatJakarta(m.openAt)}.
        </div>
      ) : (
        <>
          <section className="mb-8">
            <h2 className="mb-2 text-sm font-semibold">Deskripsi</h2>
            <p className="text-sm leading-relaxed whitespace-pre-line">{m.description || "—"}</p>
          </section>

          <section className="mb-8">
            <h2 className="mb-2 text-sm font-semibold">Materi</h2>
            {m.materialFile ? (
              <div className="bg-card flex items-center gap-3 rounded-xl border p-4">
                <FileTextIcon className="text-signal size-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{m.materialFile.originalName}</p>
                  <p className="text-muted-foreground font-mono text-[11px]">
                    PDF · {formatBytes(m.materialFile.sizeBytes)}
                  </p>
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
          </section>
        </>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold">Pengumpulan Tugas Akhir (TA)</h2>
        <div className="bg-grid rounded-xl border border-dashed p-6 text-center">
          <UploadIcon className="text-muted-foreground mx-auto mb-2 size-5" />
          <p className="text-sm font-medium">Segera hadir</p>
          <p className="text-muted-foreground text-xs">
            Form pengumpulan TA ({taMethods}, maks. {m.taMaxSizeMb} MB) akan tersedia pada tahap
            berikutnya.
          </p>
        </div>
      </section>
    </article>
  );
}
