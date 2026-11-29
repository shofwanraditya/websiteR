// Keputusan akses Tes Awal (murni, tanpa I/O). Selalu dievaluasi di server
// dengan waktu server. Data (publikasi test, jendela shift, sesi yang ada)
// diambil oleh pemanggil.

import type { ExamStatus } from "@/generated/prisma/client";

/** Jendela ujian untuk shift praktikan (test_windows). */
export type ExamWindow = { openAt: Date; closeAt: Date };

export const ACTIVE_EXAM_STATUSES = ["IN_PROGRESS", "SUSPENDED"] as const;
export const FINISHED_EXAM_STATUSES = ["SUBMITTED", "EXPIRED", "FLAGGED_DISQUALIFIED"] as const;

export function isActiveExam(status: ExamStatus): boolean {
  return (ACTIVE_EXAM_STATUSES as readonly ExamStatus[]).includes(status);
}

export function isFinishedExam(status: ExamStatus): boolean {
  return (FINISHED_EXAM_STATUSES as readonly ExamStatus[]).includes(status);
}

export type ExamAccessFacts = {
  isPublished: boolean;
  /** Jendela untuk shift praktikan; null bila tidak ada jadwal. */
  window: ExamWindow | null;
  /** Status sesi yang sudah ada milik praktikan ini; null bila belum pernah mulai. */
  sessionStatus: ExamStatus | null;
};

export type ExamAccess =
  | { ok: true; mode: "resume" | "start" }
  | { ok: false; reason: "NOT_PUBLISHED" | "NO_WINDOW" | "NOT_OPEN" | "CLOSED" | "FINISHED" };

/**
 * - sesi aktif (IN_PROGRESS/SUSPENDED)   -> boleh dilanjutkan (resume), apa pun jendelanya;
 *   timer server yang memutus akhir.
 * - sesi selesai                          -> FINISHED (tidak bisa mulai lagi; asisten harus reset).
 * - belum ada sesi                        -> butuh test terbit + jendela shift + open <= now < close.
 */
export function evaluateExamAccess(facts: ExamAccessFacts, now: Date = new Date()): ExamAccess {
  if (facts.sessionStatus !== null) {
    if (isActiveExam(facts.sessionStatus)) return { ok: true, mode: "resume" };
    return { ok: false, reason: "FINISHED" };
  }
  if (!facts.isPublished) return { ok: false, reason: "NOT_PUBLISHED" };
  if (!facts.window) return { ok: false, reason: "NO_WINDOW" };
  const t = now.getTime();
  if (t < facts.window.openAt.getTime()) return { ok: false, reason: "NOT_OPEN" };
  if (t >= facts.window.closeAt.getTime()) return { ok: false, reason: "CLOSED" };
  return { ok: true, mode: "start" };
}

export const EXAM_ACCESS_MESSAGE: Record<Extract<ExamAccess, { ok: false }>["reason"], string> = {
  NOT_PUBLISHED: "Tes Awal belum dibuka untuk modul ini.",
  NO_WINDOW: "Tidak ada jadwal Tes Awal untuk shift Anda.",
  NOT_OPEN: "Tes Awal belum dibuka. Tunggu jadwal shift Anda.",
  CLOSED: "Jadwal Tes Awal untuk shift Anda sudah ditutup.",
  FINISHED: "Anda sudah menyelesaikan Tes Awal ini. Hubungi asisten bila perlu di-reset.",
};
