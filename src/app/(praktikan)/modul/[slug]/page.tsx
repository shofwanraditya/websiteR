import { DownloadIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { moduleCode } from "@/components/modul/module-table";
import { ModuleStatusBadge } from "@/components/modul/status-badge";
import { PageHeader } from "@/components/page-header";
import { InfoList, Panel } from "@/components/panel";
import { TaStatusBadge } from "@/components/ta/ta-status-badge";
import { TaUploadForm } from "@/components/ta/upload-form";
import { Button } from "@/components/ui/button";
import { formatJakartaCompact } from "@/lib/datetime";
import { formatBytes } from "@/lib/format";
import { isLateWindowOpen } from "@/lib/module-status";
import { taStatusOf } from "@/lib/ta/status";
import { evaluateSubmissionWindow, WINDOW_CLOSED_MESSAGE } from "@/lib/ta/window";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { getMySubmission } from "@/server/services/submission.service";
import { activeAcademicPeriod, getPublishedModuleBySlug } from "@/server/services/module.service";

export const metadata: Metadata = { title: "Modul" };

export default async function ModuleDetailPage({ params, searchParams }: PageProps<"/modul/[slug]">) {
  const user = await requireRole(PRAKTIKAN_ROLES);
  const { slug } = await params;
  const sp = await searchParams;
  const m = await getPublishedModuleBySlug(slug);
  if (!m || m.academicPeriod !== activeAcademicPeriod()) notFound();
  const now = new Date();
  const code = moduleCode(m.orderNo);
  const submission = await getMySubmission(user, m.id);
  const window = evaluateSubmissionWindow(m, now);
  const status = taStatusOf(submission);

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

          <Panel title="Pengumpulan Tugas Awal" actions={<TaStatusBadge status={status} />}>
            {sp.terkirim && submission ? (
              <p
                role="status"
                className="bg-success-soft text-success border-success/25 mb-4 rounded-md border px-3 py-2 text-sm"
              >
                File berhasil dikumpulkan{submission.isLate ? " (terlambat)" : " tepat waktu"}.
              </p>
            ) : null}

            {submission ? (
              <div className="mb-4 overflow-x-auto rounded-md border">
                <table className="table-flat">
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Dikumpulkan (WIB)</th>
                      <th className="num">Revisi</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="max-w-[260px]">
                        {submission.file ? (
                          <a
                            href={`/api/files/${submission.file.id}`}
                            className="text-primary block truncate underline-offset-4 hover:underline"
                          >
                            {submission.file.originalName}
                          </a>
                        ) : (
                          "—"
                        )}
                        {submission.file ? (
                          <span className="text-muted-foreground text-xs">{formatBytes(submission.file.sizeBytes)}</span>
                        ) : null}
                      </td>
                      <td className="date">{formatJakartaCompact(submission.submittedAt)}</td>
                      <td className="num">{submission.revision}</td>
                      <td>
                        {submission.isLate ? <TaStatusBadge status={{ kind: "TERLAMBAT" }} /> : <TaStatusBadge status={{ kind: "TEPAT_WAKTU" }} />}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : null}

            {submission?.grade ? (
              <div className="mb-4 rounded-md border p-3">
                <p className="text-sm">
                  Nilai: <span className="text-base font-semibold tabular-nums">{submission.grade.score}</span>
                  <span className="text-muted-foreground"> / 100</span>
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Dinilai <span className="font-mono">{formatJakartaCompact(submission.grade.gradedAt)}</span>
                </p>
                {submission.grade.feedback ? (
                  <p className="mt-2 text-sm whitespace-pre-line">{submission.grade.feedback}</p>
                ) : null}
              </div>
            ) : null}

            {submission?.grade ? (
              <p className="text-muted-foreground text-sm">
                Tugas Awal sudah dinilai sehingga file tidak dapat diganti. Hubungi asisten bila perlu
                pengumpulan ulang.
              </p>
            ) : window.ok ? (
              <TaUploadForm
                moduleId={m.id}
                maxMb={m.taMaxSizeMb}
                replacing={!!submission}
                lateNotice={window.isLate}
              />
            ) : (
              <p className="text-muted-foreground text-sm">
                {WINDOW_CLOSED_MESSAGE[window.reason]}
                {window.reason === "NOT_OPEN" ? (
                  <>
                    {" "}
                    Dibuka <span className="font-mono text-xs">{formatJakartaCompact(m.openAt)}</span> WIB.
                  </>
                ) : null}
              </p>
            )}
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
