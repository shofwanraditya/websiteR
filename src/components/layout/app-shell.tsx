import Link from "next/link";

import { BrandMark, BrandName } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import type { SessionUser } from "@/server/auth/session";

import { NavLinks, type NavItem } from "./nav-links";
import { UserMenu } from "./user-menu";

const ROLE_LABEL: Record<SessionUser["role"], string> = {
  PRAKTIKAN: "Praktikan",
  ASISTEN: "Asisten",
  ADMIN: "Administrator",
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
      <header className="bg-card border-b">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href={homeHref} className="flex shrink-0 items-center gap-2.5" aria-label="Beranda RnEST">
            <BrandMark />
            <BrandName className="hidden sm:flex" />
          </Link>
          <NavLinks items={nav} />
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <UserMenu
              name={user.name}
              identifier={user.nim ?? user.email}
              roleLabel={ROLE_LABEL[user.role]}
            />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      <footer className="text-muted-foreground border-t py-4 text-xs">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          Laboratorium Robotics &amp; Embedded Systems (RnEST) · Portal Praktikum
        </div>
      </footer>
    </div>
  );
}
