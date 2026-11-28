// Status modul dihitung di server berdasarkan waktu server (UTC).

export type ModuleStatus = "BELUM_DIBUKA" | "DIBUKA" | "LEWAT_DEADLINE";

export type ModuleTiming = {
  openAt: Date;
  deadlineAt: Date;
  latePolicy: "LOCK" | "ALLOW_LATE";
  lateUntil: Date | null;
};

export function computeModuleStatus(m: ModuleTiming, now: Date = new Date()): ModuleStatus {
  const t = now.getTime();
  if (t < m.openAt.getTime()) return "BELUM_DIBUKA";
  if (t < m.deadlineAt.getTime()) return "DIBUKA";
  return "LEWAT_DEADLINE";
}

/** Masih menerima pengumpulan terlambat (ALLOW_LATE dan sebelum late_until). */
export function isLateWindowOpen(m: ModuleTiming, now: Date = new Date()): boolean {
  if (m.latePolicy !== "ALLOW_LATE" || !m.lateUntil) return false;
  const t = now.getTime();
  return t >= m.deadlineAt.getTime() && t < m.lateUntil.getTime();
}

/** Materi boleh diakses praktikan setelah modul dibuka. */
export function isMaterialVisible(m: Pick<ModuleTiming, "openAt">, now: Date = new Date()): boolean {
  return now.getTime() >= m.openAt.getTime();
}

export const MODULE_STATUS_LABEL: Record<ModuleStatus, string> = {
  BELUM_DIBUKA: "Belum dibuka",
  DIBUKA: "Dibuka",
  LEWAT_DEADLINE: "Lewat deadline",
};
