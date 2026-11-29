import { AppShell } from "@/components/layout/app-shell";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";

const NAV = [
  { href: "/admin/modul", label: "Kelola Modul" },
  { href: "/admin/penilaian-ta", label: "Penilaian TA" },
];

export default async function AsistenLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(STAFF_ROLES);
  return (
    <AppShell user={user} homeHref="/admin/modul" nav={NAV}>
      {children}
    </AppShell>
  );
}
