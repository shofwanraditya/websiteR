// Kebijakan akses file (murni). Data diambil oleh pemanggil.

export type FileAccessFacts = {
  /** File adalah materi modul terbit yang sudah dibuka. */
  isVisibleMaterial: boolean;
  /** Pemilik pengumpulan TA yang memakai file ini (bila ada). */
  submissionOwnerId: string | null;
};

export function canReadFile(
  user: { id: string; role: "PRAKTIKAN" | "ASISTEN" | "ADMIN" },
  facts: FileAccessFacts,
): boolean {
  if (user.role === "ASISTEN" || user.role === "ADMIN") return true;
  if (facts.isVisibleMaterial) return true;
  return facts.submissionOwnerId !== null && facts.submissionOwnerId === user.id;
}
