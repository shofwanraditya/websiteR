import { AppShell } from "@/components/layout/app-shell";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";

const NAV = [
  { href: "/dashboard", label: "Beranda" },
  { href: "/modul", label: "Modul" },
  { href: "/tugas-awal", label: "Tugas Awal" },
  { href: "/nilai", label: "Nilai" },
];

export default async function PraktikanLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(PRAKTIKAN_ROLES);
  return (
    <AppShell user={user} homeHref="/dashboard" nav={NAV}>
      {children}
    </AppShell>
  );
}
