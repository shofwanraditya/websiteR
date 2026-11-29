<!-- # Portal Praktikum RnEST

Portal praktikum Laboratorium **Robotics & Embedded Systems (RnEST)**: login praktikan/asisten,
dashboard praktikan (pengumuman, jadwal shift, modul), dan pengelolaan modul oleh asisten.

> Status: **Tahap 2** selesai (auth, RBAC, CRUD modul, dashboard). Tahap 3 = pengumpulan TA,
> Tahap 4 = mesin ujian + proctoring. Skema database untuk semua tahap sudah dibuat.
> Arsitektur lengkap: [`docs/TAHAP-1-ARSITEKTUR.md`](docs/TAHAP-1-ARSITEKTUR.md).

## Stack

Next.js 16 (App Router, TypeScript strict) · Tailwind CSS 4 + shadcn/ui · PostgreSQL 16 (Docker) ·
Prisma 7 (driver adapter `pg`) · Zod 4 · sesi berbasis DB (pola Lucia) · Argon2id (`@node-rs/argon2`) ·
Vitest.

## Setup di Windows (dev)

Prasyarat: Node.js ≥ 20 (diuji dengan Node 24), pnpm, Docker Desktop, Git.

1. Jalankan **Docker Desktop** dan tunggu sampai statusnya *running*.
2. Nyalakan database:
   ```powershell
   docker compose up -d db
   ```
3. Instal dependensi (otomatis menjalankan `prisma generate`):
   ```powershell
   pnpm install
   ```
4. Salin konfigurasi environment:
   ```powershell
   Copy-Item .env.example .env
   ```
   (Di Git Bash: `cp .env.example .env`.)
5. Terapkan migrasi:
   ```powershell
   pnpm prisma migrate dev
   ```
6. Isi data contoh:
   ```powershell
   pnpm db:seed
   ```
7. Jalankan server dev lalu buka <http://localhost:3000>:
   ```powershell
   pnpm dev
   ```

## Akun seed (HANYA untuk dev)

`pnpm db:seed` **menghapus seluruh data** lalu membuat ulang data berikut. Jangan dipakai di production.

| Peran     | Login (NIM atau email)                          | Kata sandi        | Catatan          |
| --------- | ----------------------------------------------- | ----------------- | ---------------- |
| ADMIN     | `admin@rnest.lab`                               | `Admin#RnEST2026` |                  |
| ASISTEN   | `asisten1@rnest.lab` / NIM `1101200101`         | `Asisten#2026`    | asisten SHIFT-A  |
| ASISTEN   | `asisten2@rnest.lab` / NIM `1101200102`         | `Asisten#2026`    | asisten SHIFT-B  |
| PRAKTIKAN | NIM `1101220001` … `1101220003`                 | `Praktikan#2026`  | SHIFT-A          |
| PRAKTIKAN | NIM `1101220004` … `1101220006`                 | `Praktikan#2026`  | SHIFT-B          |

Email praktikan: `<NIM>@student.rnest.lab`. Data lain: 2 shift (periode `2026/2027-1`),
2 pengumuman terbit (1 disematkan untuk semua shift, 1 khusus SHIFT-A) + 1 draf,
3 modul relatif terhadap waktu seed: Modul 1 *lewat deadline*, Modul 2 *dibuka* (dengan PDF materi,
izin terlambat), Modul 3 *belum dibuka*.

## Skrip

| Perintah            | Fungsi                                        |
| ------------------- | --------------------------------------------- |
| `pnpm dev`          | Server dev                                    |
| `pnpm build`        | Build production                              |
| `pnpm typecheck`    | `tsc --noEmit`                                |
| `pnpm lint`         | ESLint                                        |
| `pnpm test`         | Unit test (Vitest)                            |
| `pnpm db:migrate`   | `prisma migrate dev`                          |
| `pnpm db:deploy`    | `prisma migrate deploy` (production)          |
| `pnpm db:seed`      | Seed data dev (menghapus data!)               |

## Environment

| Variabel                 | Default / contoh                                        |
| ------------------------ | ------------------------------------------------------- |
| `DATABASE_URL`           | `postgresql://rnest:rnest_dev_password@localhost:5432/rnest?schema=public` |
| `UPLOAD_DIR`             | `./uploads` (file materi; tidak di-commit)              |
| `APP_ORIGIN`             | `http://localhost:3000` (verifikasi header Origin)      |
| `ACTIVE_ACADEMIC_PERIOD` | `2026/2027-1` (opsional; periode yang tampil di dashboard) |

## Struktur

```
prisma/            schema.prisma, migrations/, seed.ts
src/proxy.ts       redirect ke /login bila cookie sesi tidak ada (Next 16: pengganti middleware)
src/app/(auth)/login
src/app/(praktikan)/dashboard, modul/[slug]
src/app/(asisten)/admin/modul (daftar, baru, [id])
src/app/api/files/[id]/route.ts
src/actions/       Server Actions (auth, modul)
src/server/        server-only: auth/, services/, storage/, http/, db.ts
src/lib/           validasi Zod, utilitas waktu WIB, status modul (bisa diuji tanpa DB)
src/components/    UI (shadcn/ui di components/ui)
tests/unit/        Vitest
docs/              dokumentasi arsitektur
``` -->
