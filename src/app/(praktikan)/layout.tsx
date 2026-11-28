import { AppShell } from "@/components/layout/app-shell";
import { PRAKTIKAN_ROLES, requireRole } from "@/server/auth/guards";

export default async function PraktikanLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(PRAKTIKAN_ROLES);
  return (
    <AppShell user={user} homeHref="/dashboard" nav={[{ href: "/dashboard", label: "Dashboard" }]}>
      {children}
    </AppShell>
  );
}
