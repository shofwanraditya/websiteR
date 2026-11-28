import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-svh flex-1 items-center justify-center px-6">
      <div className="bg-grid grid-fade pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative max-w-md space-y-4 text-center">
        <p className="text-signal font-mono text-sm">HTTP 404</p>
        <h1 className="text-2xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
        <p className="text-muted-foreground text-sm">
          Halaman yang Anda cari tidak ada atau belum dipublikasikan.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </main>
  );
}
