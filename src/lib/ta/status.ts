// Status Tugas Awal yang ditampilkan ke praktikan & asisten.

export type TaStatus =
  | { kind: "BELUM" }
  | { kind: "TEPAT_WAKTU" }
  | { kind: "TERLAMBAT" }
  | { kind: "DINILAI"; score: number; isLate: boolean };

export function taStatusOf(
  submission: { isLate: boolean; grade: { score: number } | null } | null | undefined,
): TaStatus {
  if (!submission) return { kind: "BELUM" };
  if (submission.grade) return { kind: "DINILAI", score: submission.grade.score, isLate: submission.isLate };
  return submission.isLate ? { kind: "TERLAMBAT" } : { kind: "TEPAT_WAKTU" };
}
