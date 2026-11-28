import { CalendarClockIcon, MapPinIcon, PinIcon, UsersIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ModuleStatusBadge } from "@/components/modul/status-badge";
import { PageHeader } from "@/components/page-header";
import { dayName, formatJakarta, formatTimeOfDay } from "@/lib/datetime";
import { isLateWindowOpen } from "@/lib/module-status";
import { cn } from "@/lib/utils";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";
import { getEnrollment, listAnnouncementsForShift } from "@/server/services/dashboard.service";
import { activeAcademicPeriod, listPublishedModules } from "@/server/services/module.service";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireRole(PRAKTIKAN_ROLES);
  const period = activeAcademicPeriod();
  const enrollment = await getEnrollment(user.id, period);
  const [announcements, modules] = await Promise.all([
    listAnnouncementsForShift(enrollment?.shiftId ?? null),
    listPublishedModules(period),
  ]);
  const now = new Date();
  const shift = enrollment?.shift;

  return (
    <>
      <PageHeader
        eyebrow={`Periode ${period}`}
        title={`Halo, ${user.name.split(" ")[0]}`}
        description="Ringkasan praktikum, jadwal shift, dan modul yang sedang berjalan."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-8 lg:col-span-2">
          <div>
            <h2 className="mb-3 text-sm font-semibold">Modul praktikum</h2>
            {modules.length === 0 ? (
              <EmptyBox>Belum ada modul yang dipublikasikan.</EmptyBox>
            ) : (
              <ol className="bg-card divide-y overflow-hidden rounded-xl border">
                {modules.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/modul/${m.slug}`}
                      className="hover:bg-accent/60 flex flex-col gap-2 px-4 py-3.5 transition-colors sm:flex-row sm:items-center sm:gap-4"
                    >
                      <span className="text-muted-foreground w-10 font-mono text-xs">
                        M{String(m.orderNo).padStart(2, "0")}
                      </span>
                      <span className="flex-1">
                        <span className="block font-medium">{m.title}</span>
                        <span className="text-muted-foreground font-mono text-[11px]">
                          {m.status === "BELUM_DIBUKA"
                            ? `Dibuka ${formatJakarta(m.openAt)}`
                            : `Deadline ${formatJakarta(m.deadlineAt)}`}
                          {isLateWindowOpen(m, now) && m.lateUntil
                            ? ` · terlambat s.d. ${formatJakarta(m.lateUntil)}`
                            : ""}
                        </span>
                      </span>
                      <ModuleStatusBadge status={m.status} />
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold">Pengumuman</h2>
            {announcements.length === 0 ? (
              <EmptyBox>Belum ada pengumuman.</EmptyBox>
            ) : (
              <ul className="space-y-3">
                {announcements.map((a) => (
                  <li
                    key={a.id}
                    className={cn("bg-card rounded-xl border p-4", a.pinned && "border-l-signal border-l-2")}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      {a.pinned ? (
                        <PinIcon className="text-signal size-3.5" aria-label="Disematkan" />
                      ) : null}
                      <h3 className="font-medium">{a.title}</h3>
                      <span className="text-muted-foreground rounded border px-1.5 font-mono text-[10px]">
                        {a.shift ? a.shift.code : "SEMUA SHIFT"}
                      </span>
                    </div>
                    {/* Body markdown ditampilkan sebagai teks polos (aman dari XSS). */}
                    <p className="text-muted-foreground text-sm whitespace-pre-line">{a.body}</p>
                    <p className="text-muted-foreground mt-2 font-mono text-[11px]">
                      {a.author.name}
                      {a.publishedAt ? ` · ${formatJakarta(a.publishedAt)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside>
          <h2 className="mb-3 text-sm font-semibold">Jadwal shift</h2>
          {shift ? (
            <div className="bg-card relative overflow-hidden rounded-xl border p-5">
              <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
              <div className="relative space-y-4">
                <div>
                  <p className="text-signal font-mono text-xs">{shift.code}</p>
                  <p className="text-lg font-semibold">{shift.name}</p>
                </div>
                <dl className="space-y-2.5 text-sm">
                  <Row icon={<CalendarClockIcon />} label="Waktu">
                    {dayName(shift.dayOfWeek)},{" "}
                    <span className="font-mono">
                      {formatTimeOfDay(shift.startTime)}–{formatTimeOfDay(shift.endTime)} WIB
                    </span>
                  </Row>
                  <Row icon={<MapPinIcon />} label="Ruang">
                    {shift.room}
                  </Row>
                  <Row icon={<UsersIcon />} label="Asisten">
                    {shift.assistants.length ? shift.assistants.map((a) => a.user.name).join(", ") : "—"}
                  </Row>
                </dl>
              </div>
            </div>
          ) : (
            <EmptyBox>Anda belum terdaftar di shift mana pun untuk periode ini.</EmptyBox>
          )}
        </aside>
      </div>
    </>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2.5">
      <dt className="text-muted-foreground mt-0.5 [&_svg]:size-4">
        {icon}
        <span className="sr-only">{label}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function EmptyBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground rounded-xl border border-dashed px-4 py-8 text-center text-sm">
      {children}
    </div>
  );
}
