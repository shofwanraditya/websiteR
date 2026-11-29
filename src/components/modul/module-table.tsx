import Link from "next/link";

import { formatJakartaCompact } from "@/lib/datetime";
import type { ModuleStatus } from "@/lib/module-status";

import { ModuleStatusBadge } from "./status-badge";

export type ModuleRow = {
  id: string;
  orderNo: number;
  slug: string;
  title: string;
  openAt: Date;
  deadlineAt: Date;
  status: ModuleStatus;
};

export function moduleCode(orderNo: number): string {
  return `M${String(orderNo).padStart(2, "0")}`;
}

/** Tabel modul praktikan: Kode, Judul, Dibuka, Deadline, Status. */
export function ModuleTable({ modules }: { modules: ModuleRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="table-flat min-w-[720px]">
        <thead>
          <tr>
            <th className="w-16">Kode</th>
            <th>Judul</th>
            <th>Dibuka (WIB)</th>
            <th>Deadline (WIB)</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {modules.map((m) => (
            <tr key={m.id}>
              <td className="font-mono text-xs">{moduleCode(m.orderNo)}</td>
              <td>
                <Link href={`/modul/${m.slug}`} className="text-primary underline-offset-4 hover:underline">
                  {m.title}
                </Link>
              </td>
              <td className="date">{formatJakartaCompact(m.openAt)}</td>
              <td className="date">{formatJakartaCompact(m.deadlineAt)}</td>
              <td>
                <ModuleStatusBadge status={m.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
