import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BrandMark, BrandName } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentUser, homePathFor } from "@/server/auth/guards";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  return (
    <div className="relative flex min-h-svh flex-col">
      <div className="bg-grid grid-fade pointer-events-none absolute inset-0" aria-hidden="true" />
      <header className="relative flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <BrandName />
        </div>
        <ThemeToggle />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-sm">
          <div className="mb-8 space-y-2">
            <p className="text-signal font-mono text-xs tracking-widest uppercase">
              Lab Robotics &amp; Embedded Systems
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">Masuk ke portal</h1>
            <p className="text-muted-foreground text-sm">
              Gunakan NIM atau email institusi beserta kata sandi Anda.
            </p>
          </div>
          <div className="bg-card rounded-xl border p-6 shadow-sm">
            <LoginForm />
          </div>
          <p className="text-muted-foreground mt-6 text-xs">
            Lupa kata sandi? Hubungi asisten praktikum shift Anda.
          </p>
        </div>
      </main>
    </div>
  );
}
