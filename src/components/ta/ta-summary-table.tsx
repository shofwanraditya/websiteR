import Link from "next/link";

import { moduleCode } from "@/components/modul/module-table";
import { formatJakartaCompact } from "@/lib/datetime";
import { taStatusOf } from "@/lib/ta/status";

import { TaStatusBadge } from "./ta-status-badge";

type Row = {
  module: { id: string; orderNo: number; slug: string; title: string; deadlineAt: Date };
  submission: { submittedAt: Date; isLate: boolean; revision: number; grade: { score: number } | null } | null;
};

/** Tabel modul × status Tugas Awal untuk praktikan. */
export function TaSummaryTable({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="table-flat min-w-[720px]">
        <thead>
          <tr>
            <th className="w-16">Kode</th>
            <th>Modul</th>
            <th>Deadline (WIB)</th>
            <th>Dikumpulkan (WIB)</th>
            <th className="num">Revisi</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ module: m, submission: s }) => (
            <tr key={m.id}>
              <td className="font-mono text-xs">{moduleCode(m.orderNo)}</td>
              <td>
                <Link href={`/modul/${m.slug}`} className="text-primary underline-offset-4 hover:underline">
                  {m.title}
                </Link>
              </td>
              <td className="date">{formatJakartaCompact(m.deadlineAt)}</td>
              <td className="date">{s ? formatJakartaCompact(s.submittedAt) : "—"}</td>
              <td className="num">{s ? s.revision : "—"}</td>
              <td>
                <TaStatusBadge status={taStatusOf(s)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
