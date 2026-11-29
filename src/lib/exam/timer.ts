// Timer ujian (murni). Timer bersifat server-authoritative: expiresAt disimpan
// di DB saat sesi dibuat; klien hanya menampilkan sisa waktu.

export function computeExpiry(startedAt: Date, durationMinutes: number): Date {
  return new Date(startedAt.getTime() + durationMinutes * 60_000);
}

/** Expiry efektif = yang lebih awal antara (mulai + durasi) dan penutupan jendela shift. */
export function effectiveExpiry(startedAt: Date, durationMinutes: number, windowCloseAt: Date): Date {
  const byDuration = computeExpiry(startedAt, durationMinutes).getTime();
  return new Date(Math.min(byDuration, windowCloseAt.getTime()));
}

export function remainingMs(expiresAt: Date, now: Date = new Date()): number {
  return Math.max(0, expiresAt.getTime() - now.getTime());
}

export function isTimeUp(expiresAt: Date, now: Date = new Date()): boolean {
  return now.getTime() >= expiresAt.getTime();
}
