import { LogOutIcon } from "lucide-react";
import Link from "next/link";

import { logoutAction } from "@/actions/auth";
import { BrandMark, BrandName } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/server/auth/session";

import { NavLinks, type NavItem } from "./nav-links";

const ROLE_LABEL: Record<SessionUser["role"], string> = {
  PRAKTIKAN: "Praktikan",
  ASISTEN: "Asisten",
  ADMIN: "Admin",
};

export function AppShell({
  user,
  nav,
  homeHref,
  children,
}: {
  user: SessionUser;
  nav: NavItem[];
  homeHref: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="bg-background/85 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href={homeHref} className="flex items-center gap-2.5" aria-label="Beranda RnEST">
            <BrandMark className="size-6" />
            <BrandName className="hidden sm:flex" />
          </Link>
          <NavLinks items={nav} />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <div className="hidden text-right leading-tight md:block">
              <div className="text-sm font-medium">{user.name}</div>
              <div className="text-muted-foreground font-mono text-[11px]">
                {user.nim ?? user.email} · {ROLE_LABEL[user.role]}
              </div>
            </div>
            <ThemeToggle />
            <form action={logoutAction}>
              <Button type="submit" variant="ghost" size="icon" aria-label="Keluar" title="Keluar">
                <LogOutIcon />
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <footer className="text-muted-foreground border-t py-4 text-center font-mono text-[11px]">
        RnEST Lab · Portal Praktikum
      </footer>
    </div>
  );
}
