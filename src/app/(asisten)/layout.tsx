import { AppShell } from "@/components/layout/app-shell";
import { STAFF_ROLES, requireRole } from "@/server/auth/guards";

export default async function AsistenLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(STAFF_ROLES);
  return (
    <AppShell user={user} homeHref="/admin/modul" nav={[{ href: "/admin/modul", label: "Modul" }]}>
      {children}
    </AppShell>
  );
}
