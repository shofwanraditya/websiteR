import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BrandMark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentUser, homePathFor } from "@/server/auth/guards";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  return (
    <div className="flex min-h-svh flex-col">
      <div className="flex justify-end px-4 py-3">
        <ThemeToggle />
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pt-[8vh] pb-16">
        <div className="w-full max-w-[400px]">
          <div className="bg-card rounded-md border px-7 py-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <BrandMark className="mb-3 size-14" />
              <h1 className="text-lg font-semibold">Masuk Portal Praktikum RnEST</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                Laboratorium Robotics &amp; Embedded Systems
              </p>
            </div>
            <LoginForm />
          </div>
          <p className="text-muted-foreground mt-4 text-center text-xs">
            Kendala akun? Hubungi asisten praktikum shift Anda.
          </p>
        </div>
      </main>
    </div>
  );
}
