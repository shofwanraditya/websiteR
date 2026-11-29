import { DownloadIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { moduleCode } from "@/components/modul/module-table";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatJakartaCompact } from "@/lib/datetime";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";
import { ServiceError } from "@/server/services/errors";
import { listSubmissionsForModule } from "@/server/services/grading.service";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Penilaian Tugas Awal" };

const idSchema = z.uuid();

export default async function ModulePenilaianPage({
  params,
  searchParams,
}: PageProps<"/admin/penilaian-ta/[moduleId]">) {
  const user = await requireRole(STAFF_ROLES);
  const { moduleId } = await params;
  if (!idSchema.safeParse(moduleId).success) notFound();
  const sp = await searchParams;
  const shiftId = typeof sp.shift === "string" && idSchema.safeParse(sp.shift).success ? sp.shift : undefined;

  let data;
  try {
    data = await listSubmissionsForModule(user, moduleId, shiftId);
  } catch (err) {
    if (err instanceof ServiceError && err.code === "NOT_FOUND") notFound();
    throw err;
  }
  const { module: m, rows, shifts } = data;

  const submitted = rows.filter((r) => r.submission).length;
  const graded = rows.filter((r) => r.submission?.grade).length;

  return (
    <>
      <PageHeader
        breadcrumb={[
          { label: "Penilaian TA", href: "/admin/penilaian-ta" },
          { label: moduleCode(m.orderNo) },
        ]}
        title={m.title}
        description={`${submitted} terkumpul · ${graded} dinilai · deadline ${formatJakartaCompact(m.deadlineAt)} WIB`}
        actions={
          <Button asChild variant="outline">
            <Link href={`/admin/penilaian-ta/export?moduleId=${m.id}`} prefetch={false}>
              <DownloadIcon /> Ekspor modul (CSV)
            </Link>
          </Button>
        }
      />

      {sp.direset ? (
        <p role="status" className="bg-success-soft text-success border-success/25 mb-4 rounded-md border px-3 py-2 text-sm">
          Pengumpulan berhasil di-reset. Praktikan dapat mengumpulkan ulang.
        </p>
      ) : null}

      {shifts.length > 1 ? (
        <div className="mb-4 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-muted-foreground mr-1">Shift:</span>
          <FilterLink href={`/admin/penilaian-ta/${m.id}`} active={!shiftId}>
            Semua
          </FilterLink>
          {shifts.map((s) => (
            <FilterLink
              key={s.id}
              href={`/admin/penilaian-ta/${m.id}?shift=${s.id}`}
              active={shiftId === s.id}
            >
              {s.code}
            </FilterLink>
          ))}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="bg-card text-muted-foreground rounded-md border px-4 py-10 text-center text-sm">
          Tidak ada praktikan terdaftar untuk filter ini.
        </div>
      ) : (
        <div className="bg-card overflow-x-auto rounded-md border">
          <table className="table-flat min-w-[880px]">
            <thead>
              <tr>
                <th>NIM</th>
                <th>Nama</th>
                <th>Shift</th>
                <th>Dikumpulkan (WIB)</th>
                <th className="num">Revisi</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const s = r.submission;
                return (
                  <tr key={r.user.id}>
                    <td className="font-mono text-xs">{r.user.nim}</td>
                    <td>{r.user.name}</td>
                    <td className="font-mono text-xs">{r.shift.code}</td>
                    <td className="date">{s ? formatJakartaCompact(s.submittedAt) : "—"}</td>
                    <td className="num tabular-nums">{s ? s.revision : "—"}</td>
                    <td>
                      {!s ? (
                        <StatusBadge tone="neutral">Belum kumpul</StatusBadge>
                      ) : s.grade ? (
                        <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
                          <span className="bg-primary size-1.5 rounded-full" aria-hidden="true" />
                          Dinilai <span className="font-medium tabular-nums">{s.grade.score}</span>
                        </span>
                      ) : s.isLate ? (
                        <StatusBadge tone="warning">Terlambat</StatusBadge>
                      ) : (
                        <StatusBadge tone="success">Tepat waktu</StatusBadge>
                      )}
                    </td>
                    <td>
                      {s ? (
                        <Link
                          href={`/admin/penilaian-ta/${m.id}/${s.id}`}
                          className="text-primary text-sm underline-offset-4 hover:underline"
                        >
                          {s.grade ? "Lihat" : "Nilai"} →
                        </Link>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        "inline-flex h-7 items-center rounded-sm border px-2 font-mono text-xs",
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-background hover:bg-muted border-border",
      )}
    >
      {children}
    </Link>
  );
}
