// Utilitas waktu. Semua input admin dimasukkan dalam zona Asia/Jakarta (WIB,
// UTC+7, tanpa DST) dan disimpan sebagai UTC (timestamptz).

export const APP_TIME_ZONE = "Asia/Jakarta";
const JAKARTA_OFFSET = "+07:00";
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

const LOCAL_INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "2026-11-28T08:00" (WIB) → Date UTC. null jika format/tanggal tidak valid. */
export function jakartaLocalToUtc(value: string): Date | null {
  const m = LOCAL_INPUT_RE.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number) as [number, number, number, number, number, number];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const date = new Date(`${value.trim()}:00${JAKARTA_OFFSET}`);
  if (Number.isNaN(date.getTime())) return null;
  // Tolak tanggal yang "meluap" (mis. 31 Februari).
  const back = new Date(date.getTime() + JAKARTA_OFFSET_MS);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() + 1 !== mo || back.getUTCDate() !== d) {
    return null;
  }
  return date;
}

/** Date UTC → nilai untuk <input type="datetime-local"> dalam WIB. */
export function utcToJakartaLocalInput(date: Date): string {
  return new Date(date.getTime() + JAKARTA_OFFSET_MS).toISOString().slice(0, 16);
}

const fmtDateTime = new Intl.DateTimeFormat("id-ID", {
  timeZone: APP_TIME_ZONE,
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Tampilan ramah: "Sab, 28 Nov 2026 08.00 WIB". */
export function formatJakarta(date: Date): string {
  return `${fmtDateTime.format(date)} WIB`;
}

const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

/** 1 = Senin … 7 = Minggu */
export function dayName(dayOfWeek: number): string {
  return DAY_NAMES[dayOfWeek - 1] ?? "?";
}

/** Kolom Postgres `time` dibaca Prisma sebagai Date 1970-01-01Txx:yy:00Z. */
export function formatTimeOfDay(date: Date): string {
  return date.toISOString().slice(11, 16);
}

/** Ringkas untuk tabel: "28/11/2026 08:00" (WIB). */
export function formatJakartaCompact(date: Date): string {
  const d = new Date(date.getTime() + JAKARTA_OFFSET_MS);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** ISO 8601 dengan offset WIB, untuk ekspor: "2026-11-28T08:00:00+07:00". */
export function formatJakartaIso(date: Date): string {
  return `${new Date(date.getTime() + JAKARTA_OFFSET_MS).toISOString().slice(0, 19)}${JAKARTA_OFFSET}`;
}
