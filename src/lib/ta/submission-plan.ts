// Keputusan murni untuk pengumpulan & reset Tugas Awal (tanpa I/O, mudah diuji).

export type ExistingSubmission = {
  id: string;
  revision: number;
  fileId: string | null;
  file: { id: string; storageKey: string } | null;
  grade: { score: number } | null;
};

export type SubmissionPlan =
  | {
      ok: true;
      mode: "create" | "replace";
      revision: number;
      isLate: boolean;
      /** Baris `files` lama yang dihapus di transaksi yang sama. */
      staleFileId: string | null;
      /** Objek storage lama yang dihapus SETELAH transaksi berhasil. */
      staleStorageKey: string | null;
    }
  | { ok: false; reason: "GRADED" };

/** Pengumpulan pertama → revisi 1; penggantian → revisi + 1 dan file lama dibuang. */
export function planSubmission(existing: ExistingSubmission | null, isLate: boolean): SubmissionPlan {
  if (!existing) {
    return { ok: true, mode: "create", revision: 1, isLate, staleFileId: null, staleStorageKey: null };
  }
  // Setelah dinilai, praktikan tidak bisa mengganti file; asisten harus me-reset.
  if (existing.grade) return { ok: false, reason: "GRADED" };
  return {
    ok: true,
    mode: "replace",
    revision: existing.revision + 1,
    isLate,
    staleFileId: existing.file?.id ?? existing.fileId,
    staleStorageKey: existing.file?.storageKey ?? null,
  };
}

export type ResetPlan = {
  submissionId: string;
  /** Nilai ikut terhapus (FK ON DELETE CASCADE) — dicatat untuk audit. */
  hadGrade: boolean;
  fileId: string | null;
  storageKey: string | null;
};

/** Reset = hapus pengumpulan + nilai + file, sehingga praktikan dapat mengumpulkan ulang. */
export function planReset(existing: ExistingSubmission): ResetPlan {
  return {
    submissionId: existing.id,
    hadGrade: existing.grade !== null,
    fileId: existing.file?.id ?? existing.fileId,
    storageKey: existing.file?.storageKey ?? null,
  };
}
