// Jendela pengumpulan Tugas Awal. Selalu dihitung di server dengan waktu server.

import type { ModuleTiming } from "@/lib/module-status";

export type SubmissionWindow =
  | { ok: true; isLate: boolean }
  | { ok: false; reason: "NOT_OPEN" | "CLOSED" };

/**
 * - sebelum open_at                      → ditolak (NOT_OPEN)
 * - open_at ≤ now < deadline_at          → diterima, tepat waktu
 * - ALLOW_LATE dan deadline ≤ now < late_until → diterima, terlambat
 * - selain itu                           → ditolak (CLOSED)
 */
export function evaluateSubmissionWindow(m: ModuleTiming, now: Date = new Date()): SubmissionWindow {
  const t = now.getTime();
  if (t < m.openAt.getTime()) return { ok: false, reason: "NOT_OPEN" };
  if (t < m.deadlineAt.getTime()) return { ok: true, isLate: false };
  if (m.latePolicy === "ALLOW_LATE" && m.lateUntil && t < m.lateUntil.getTime()) {
    return { ok: true, isLate: true };
  }
  return { ok: false, reason: "CLOSED" };
}

export const WINDOW_CLOSED_MESSAGE: Record<"NOT_OPEN" | "CLOSED", string> = {
  NOT_OPEN: "Pengumpulan belum dibuka untuk modul ini.",
  CLOSED: "Batas waktu pengumpulan sudah lewat.",
};
