// Mesin pelanggaran proctoring (murni). Server yang mencatat; asisten yang
// menilai validitasnya. Lihat PRD 5.4.

import type { ProctorEventType } from "@/generated/prisma/client";

export const DEDUP_WINDOW_MS = 2000;

const VIOLATION_TYPES = new Set<ProctorEventType>([
  "SCREEN_SHARE_STOPPED",
  "TAB_HIDDEN",
  "WINDOW_BLUR",
  "FULLSCREEN_EXIT",
  "COPY",
  "PASTE",
  "CUT",
  "CONTEXT_MENU",
  "DEVTOOLS_SHORTCUT",
  "WRONG_DISPLAY_SURFACE",
  "HEARTBEAT_LOST",
]);

export function isViolation(type: ProctorEventType): boolean {
  return VIOLATION_TYPES.has(type);
}

/** Share layar berhenti / salah permukaan -> soal dikunci sampai share aktif lagi. */
export function suspendsExam(type: ProctorEventType): boolean {
  return type === "SCREEN_SHARE_STOPPED" || type === "WRONG_DISPLAY_SURFACE";
}

export type ViolationDecision = { isViolation: boolean; counted: boolean };

/**
 * Pelanggaran dihitung kecuali duplikat tipe yang sama dalam DEDUP_WINDOW_MS
 * (anti-spam). lastCountedSameTypeMs = waktu server pelanggaran TERHITUNG
 * terakhir untuk tipe yang sama (null bila belum ada).
 */
export function decideViolation(
  type: ProctorEventType,
  lastCountedSameTypeMs: number | null,
  nowMs: number,
  dedupMs: number = DEDUP_WINDOW_MS,
): ViolationDecision {
  if (!isViolation(type)) return { isViolation: false, counted: false };
  if (lastCountedSameTypeMs !== null && nowMs - lastCountedSameTypeMs < dedupMs) {
    return { isViolation: true, counted: false };
  }
  return { isViolation: true, counted: true };
}

export function reachedViolationLimit(countedViolations: number, maxViolations: number): boolean {
  return countedViolations >= maxViolations;
}
