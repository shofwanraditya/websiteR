import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-1 items-center justify-center px-6">
      <div className="bg-card w-full max-w-md rounded-md border px-6 py-8 text-center">
        <p className="text-muted-foreground text-sm">Kode galat 404</p>
        <h1 className="mt-1 text-lg font-semibold">Halaman tidak ditemukan</h1>
        <p className="text-muted-foreground mt-2 text-sm">Halaman yang Anda cari tidak ada atau belum dipublikasikan.</p>
        <Button asChild variant="outline" className="mt-5">
          <Link href="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </main>
  );
}
