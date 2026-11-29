import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { moduleCode } from "@/components/modul/module-table";
import { PageHeader } from "@/components/page-header";
import { InfoList, Panel } from "@/components/panel";
import { StatusBadge } from "@/components/status-badge";
import { GradeForm, ResetSubmissionButton } from "@/components/ta/grade-form";
import { Button } from "@/components/ui/button";
import { formatJakarta } from "@/lib/datetime";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { getSubmissionForGrading } from "@/server/services/grading.service";

export const metadata: Metadata = { title: "Nilai Tugas Awal" };

const idSchema = z.uuid();

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export default async function GradeSubmissionPage({
  params,
  searchParams,
}: PageProps<"/admin/penilaian-ta/[moduleId]/[submissionId]">) {
  const user = await requireRole(STAFF_ROLES);
  const { moduleId, submissionId } = await params;
  if (!idSchema.safeParse(moduleId).success || !idSchema.safeParse(submissionId).success) notFound();
  const sp = await searchParams;

  const sub = await getSubmissionForGrading(user, moduleId, submissionId);
  if (!sub) notFound();

  const studentLabel = `${sub.user.name} (${sub.user.nim})`;
  const defaults = {
    score: sub.grade ? String(sub.grade.score) : "",
    feedback: sub.grade?.feedback ?? "",
  };

  return (
    <>
      <PageHeader
        breadcrumb={[
          { label: "Penilaian TA", href: "/admin/penilaian-ta" },
          { label: moduleCode(sub.module.orderNo), href: `/admin/penilaian-ta/${sub.module.id}` },
          { label: sub.user.nim ?? "Pengumpulan" },
        ]}
        title={studentLabel}
        description={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            {sub.isLate ? (
              <StatusBadge tone="warning">Terlambat</StatusBadge>
            ) : (
              <StatusBadge tone="success">Tepat waktu</StatusBadge>
            )}
            {sub.grade ? (
              <StatusBadge tone="outline">Sudah dinilai: {sub.grade.score}</StatusBadge>
            ) : null}
            <span className="text-muted-foreground">· {sub.module.title}</span>
          </span>
        }
        actions={
          sub.nextUngradedId ? (
            <Button asChild variant="outline">
              <Link href={`/admin/penilaian-ta/${sub.module.id}/${sub.nextUngradedId}`}>
                Berikutnya belum dinilai →
              </Link>
            </Button>
          ) : null
        }
      />

      {sp.tersimpan ? (
        <p role="status" className="bg-success-soft text-success border-success/25 mb-4 rounded-md border px-3 py-2 text-sm">
          Nilai tersimpan.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0 space-y-2">
          {sub.file ? (
            <>
              <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono">{sub.file.originalName}</span>
                <span className="shrink-0">
                  {formatSize(sub.file.sizeBytes)} ·{" "}
                  <a
                    href={`/api/files/${sub.file.id}`}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    Unduh
                  </a>
                </span>
              </div>
              <iframe
                src={`/api/files/${sub.file.id}/view`}
                title={`PDF Tugas Awal ${studentLabel}`}
                sandbox="allow-same-origin"
                className="bg-muted h-[78vh] w-full rounded-md border"
              />
            </>
          ) : (
            <div className="bg-card text-muted-foreground rounded-md border px-4 py-10 text-center text-sm">
              Pengumpulan ini tidak memiliki file PDF.
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <Panel title="Detail pengumpulan">
            <InfoList
              items={[
                { label: "NIM", value: <span className="font-mono">{sub.user.nim}</span> },
                { label: "Nama", value: sub.user.name },
                { label: "Shift", value: sub.shift ? `${sub.shift.code} — ${sub.shift.name}` : "—" },
                { label: "Dikumpulkan", value: formatJakarta(sub.submittedAt) },
                { label: "Revisi", value: <span className="tabular-nums">{sub.revision}</span> },
                ...(sub.grade
                  ? [
                      {
                        label: "Dinilai oleh",
                        value: `${sub.grade.grader?.name ?? "—"} · ${formatJakarta(sub.grade.gradedAt)}`,
                      },
                    ]
                  : []),
              ]}
            />
          </Panel>

          <Panel title={sub.grade ? "Perbarui nilai" : "Beri nilai"}>
            <GradeForm
              moduleId={sub.module.id}
              submissionId={sub.id}
              revision={sub.revision}
              defaults={defaults}
            />
          </Panel>

          <Panel title="Zona berbahaya">
            <p className="text-muted-foreground mb-3 text-sm">
              Reset menghapus file, nilai, dan feedback sehingga praktikan dapat mengumpulkan ulang —
              termasuk setelah dinilai.
            </p>
            <ResetSubmissionButton
              moduleId={sub.module.id}
              submissionId={sub.id}
              studentLabel={studentLabel}
            />
          </Panel>
        </aside>
      </div>
    </>
  );
}
