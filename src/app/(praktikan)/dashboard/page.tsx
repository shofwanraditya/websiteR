import type { Metadata } from "next";
import Link from "next/link";

import { ModuleTable, moduleCode } from "@/components/modul/module-table";
import { PageHeader } from "@/components/page-header";
import { EmptyState, InfoList, Panel } from "@/components/panel";
import { TaSummaryTable } from "@/components/ta/ta-summary-table";
import { dayName, formatJakartaCompact, formatTimeOfDay } from "@/lib/datetime";
import { isLateWindowOpen } from "@/lib/module-status";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { getEnrollment, listAnnouncementsForShift } from "@/server/services/dashboard.service";
import { activeAcademicPeriod, listPublishedModules } from "@/server/services/module.service";
import { listMySubmissions } from "@/server/services/submission.service";

export const metadata: Metadata = { title: "Beranda" };

export default async function DashboardPage() {
  const user = await requireRole(PRAKTIKAN_ROLES);
  const period = activeAcademicPeriod();
  const enrollment = await getEnrollment(user.id, period);
  const [announcements, modules, submissions] = await Promise.all([
    listAnnouncementsForShift(enrollment?.shiftId ?? null, 3),
    listPublishedModules(period),
    listMySubmissions(user),
  ]);
  const byModule = new Map(submissions.map((s) => [s.moduleId, s]));
  const now = new Date();
  const shift = enrollment?.shift;
  const active = modules.filter((m) => m.status === "DIBUKA" || isLateWindowOpen(m, now));

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Beranda" }]}
        title="Beranda"
        description={
          <>
            {user.name} · <span className="font-mono">{user.nim}</span> · Periode {period}
          </>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Panel title="Jadwal shift">
          {shift ? (
            <InfoList
              items={[
                { label: "Shift", value: `${shift.code} — ${shift.name}` },
                {
                  label: "Waktu",
                  value: (
                    <>
                      {dayName(shift.dayOfWeek)},{" "}
                      <span className="font-mono text-xs">
                        {formatTimeOfDay(shift.startTime)}–{formatTimeOfDay(shift.endTime)}
                      </span>{" "}
                      WIB
                    </>
                  ),
                },
                { label: "Ruang", value: shift.room },
                {
                  label: "Asisten",
                  value: shift.assistants.length
                    ? shift.assistants.map((a) => a.user.name).join(", ")
                    : "—",
                },
              ]}
            />
          ) : (
            <EmptyState>Anda belum terdaftar di shift mana pun untuk periode ini.</EmptyState>
          )}
        </Panel>

        <Panel title="Pengumuman terbaru" bodyClassName="p-0">
          {announcements.length === 0 ? (
            <div className="p-4">
              <EmptyState>Belum ada pengumuman.</EmptyState>
            </div>
          ) : (
            <ul className="divide-y">
              {announcements.map((a) => (
                <li key={a.id} className="px-4 py-3">
                  <p className="text-sm font-medium">
                    {a.title}
                    {a.pinned ? (
                      <span className="text-primary ml-1.5 text-xs font-normal">(disematkan)</span>
                    ) : null}
                  </p>
                  {/* Body markdown ditampilkan sebagai teks polos (aman dari XSS). */}
                  <p className="text-muted-foreground mt-0.5 line-clamp-2 text-sm whitespace-pre-line">
                    {a.body}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {a.shift ? a.shift.code : "Semua shift"} · {a.author.name}
                    {a.publishedAt ? (
                      <>
                        {" · "}
                        <span className="font-mono">{formatJakartaCompact(a.publishedAt)}</span>
                      </>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Modul aktif" bodyClassName="p-0">
          {active.length === 0 ? (
            <div className="p-4">
              <EmptyState>Tidak ada modul yang sedang berjalan.</EmptyState>
            </div>
          ) : (
            <ul className="divide-y">
              {active.map((m) => (
                <li key={m.id} className="px-4 py-3">
                  <Link
                    href={`/modul/${m.slug}`}
                    className="text-primary text-sm underline-offset-4 hover:underline"
                  >
                    <span className="font-mono text-xs">{moduleCode(m.orderNo)}</span> {m.title}
                  </Link>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {isLateWindowOpen(m, now) && m.lateUntil ? (
                      <>
                        Masa terlambat s.d.{" "}
                        <span className="font-mono">{formatJakartaCompact(m.lateUntil)}</span>
                      </>
                    ) : (
                      <>
                        Deadline <span className="font-mono">{formatJakartaCompact(m.deadlineAt)}</span>
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Daftar modul" bodyClassName="p-0">
        {modules.length === 0 ? (
          <div className="p-4">
            <EmptyState>Belum ada modul yang dipublikasikan.</EmptyState>
          </div>
        ) : (
          <ModuleTable modules={modules} />
        )}
      </Panel>

      <Panel
        title="Tugas Awal"
        className="mt-6"
        bodyClassName="p-0"
        actions={
          <Link href="/tugas-awal" className="text-primary text-sm underline-offset-4 hover:underline">
            Lihat semua
          </Link>
        }
      >
        {modules.length === 0 ? (
          <div className="p-4">
            <EmptyState>Belum ada modul.</EmptyState>
          </div>
        ) : (
          <TaSummaryTable rows={modules.map((m) => ({ module: m, submission: byModule.get(m.id) ?? null }))} />
        )}
      </Panel>
    </>
  );
}
