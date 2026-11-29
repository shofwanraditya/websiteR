import { StatusBadge } from "@/components/status-badge";
import type { TaStatus } from "@/lib/ta/status";

/** Belum kumpul (abu), Tepat waktu (hijau), Terlambat (amber), Dinilai N (teks + titik marun). */
export function TaStatusBadge({ status }: { status: TaStatus }) {
  switch (status.kind) {
    case "BELUM":
      return <StatusBadge tone="neutral">Belum kumpul</StatusBadge>;
    case "TEPAT_WAKTU":
      return <StatusBadge tone="success">Tepat waktu</StatusBadge>;
    case "TERLAMBAT":
      return <StatusBadge tone="warning">Terlambat</StatusBadge>;
    case "DINILAI":
      return (
        <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
          <span className="bg-primary size-1.5 rounded-full" aria-hidden="true" />
          Dinilai <span className="font-medium tabular-nums">{status.score}</span>
        </span>
      );
  }
}
