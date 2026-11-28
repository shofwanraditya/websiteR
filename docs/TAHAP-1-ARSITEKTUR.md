# Tahap 1 — Arsitektur Portal Praktikum RnEST

Dokumen ini merangkum keputusan arsitektur yang disetujui pada Tahap 1 dan menjadi acuan
implementasi Tahap 2 (auth + modul), Tahap 3 (pengumpulan TA), dan Tahap 4 (ujian + proctoring).

## 1. Stack

| Lapisan        | Pilihan                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| Framework      | Next.js 16 App Router, TypeScript `strict`, React 19 (React Compiler)   |
| UI             | Tailwind CSS 4, shadcn/ui (Radix), lucide-react, next-themes            |
| Tipografi      | IBM Plex Sans (teks), JetBrains Mono (kode, ID, NIM, timestamp)         |
| Database       | PostgreSQL 16 (docker-compose service `db`)                             |
| ORM            | Prisma 7 + driver adapter `@prisma/adapter-pg`, migrasi SQL             |
| Validasi       | Zod 4 di setiap Server Action / route handler                           |
| Auth           | Sesi berbasis DB (pola Lucia), Argon2id (`@node-rs/argon2`)             |
| Storage file   | Interface `StorageDriver`; driver disk lokal (`./uploads`) untuk dev    |
| Test           | Vitest (unit)                                                           |

Catatan Next.js 16: `middleware.ts` kini bernama `proxy.ts`; `forbidden()` memakai
`experimental.authInterrupts`. Cache Components **dimatikan** karena hampir semua halaman
bergantung pada sesi (dirender dinamis per permintaan).

## 2. Struktur folder

```
prisma/{schema.prisma, migrations/, seed.ts}
src/proxy.ts                      # cek keberadaan cookie saja
src/app/(auth)/login              # halaman login
src/app/(praktikan)/{dashboard, modul/[slug]}
src/app/(asisten)/admin/modul     # daftar, baru, [id] (edit + hapus/publikasi)
src/app/api/files/[id]/route.ts   # unduh file dengan pemeriksaan izin
src/actions/                      # Server Actions ("use server")
src/server/                       # "server-only"
  auth/    session.ts, token.ts, password.ts, guards.ts, login.service.ts
  services/ module.service.ts, dashboard.service.ts, file.service.ts, audit.service.ts
  storage/ driver.ts (interface), local-driver.ts
  http/    request.ts (verifikasi Origin, IP/UA)
  db.ts
src/lib/{validation/, datetime.ts, module-status.ts}   # murni, bisa diuji
tests/unit/
```

## 3. Keamanan

- **Sesi**: token acak 32 byte (base64url) di cookie `rnest_session` (`HttpOnly`, `SameSite=Lax`,
  `Secure` di production). DB hanya menyimpan `SHA-256(token)` sebagai `auth_sessions.id`.
  Masa berlaku 7 hari, *sliding*: diperpanjang di DB bila sisa < 3,5 hari; umur cookie diperbarui
  oleh `proxy.ts` pada request GET. Pengguna nonaktif → sesi dihapus saat validasi.
- **Login**: satu kolom NIM *atau* email (email dinormalisasi lowercase). Pesan gagal generik.
  Rate limit 5 kegagalan / identifier / 15 menit (tabel `login_attempts`). Verifikasi hash dummy
  saat akun tidak ada agar waktu respons tidak membocorkan keberadaan akun.
- **RBAC**: `proxy.ts` hanya mengecek keberadaan cookie. Pemeriksaan sebenarnya adalah
  `requireRole()` di setiap layout, halaman, Server Action, dan route handler. Peran salah →
  `forbidden()` (HTTP 403). ASISTEN & ADMIN → `/admin/*`; PRAKTIKAN → `/dashboard`, `/modul/*`.
- **Server Actions**: selalu `requireRole` + validasi Zod; `user_id`, peran, dan nilai tidak pernah
  diambil dari klien. Header `Origin` diverifikasi (permintaan tanpa Origin ditolak) selain
  pemeriksaan CSRF bawaan Next. Helper `verifyRequestOrigin()` untuk route mutasi kustom.
- **File**: PDF materi maks 20 MB, diverifikasi dengan magic bytes `%PDF-`, disimpan dengan kunci
  acak 48 hex (nama asli hanya di DB). `/api/files/[id]` melayani dengan `Content-Disposition:
  attachment`, `Content-Type` dari DB, `X-Content-Type-Options: nosniff`, `Cache-Control: private,
  no-store`. Praktikan hanya boleh mengunduh materi modul terbit yang sudah dibuka; selain itu 404.
- **Header**: CSP, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy`, HSTS (production) di `next.config.ts`.
- **Audit**: setiap create/update/publish/unpublish/delete modul ditulis ke `admin_audit_logs`
  (before/after JSON) dalam transaksi yang sama.
- **Waktu**: semua kolom `timestamptz`, diisi server. Input admin dalam WIB (Asia/Jakarta, UTC+7),
  disimpan UTC. Status modul dihitung di server.

## 4. Skema database

Semua `id` bertipe `uuid` kecuali dinyatakan lain. Kolom bertanda **CHECK** ditegakkan lewat SQL
mentah di migrasi `init` (Prisma tidak mendukung CHECK).

| Tabel               | Kolom utama & aturan                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| `users`             | `nim` unik nullable, `email` unik (lowercase, CHECK), `role` PRAKTIKAN/ASISTEN/ADMIN, `is_active`. CHECK `role <> 'PRAKTIKAN' OR nim IS NOT NULL` |
| `auth_sessions`     | `id` = SHA-256 hex token (PK), `user_id` FK cascade, `expires_at`, `ip`, `user_agent`; idx user_id, expires_at |
| `login_attempts`    | `identifier`, `ip`, `success`; idx (identifier, created_at)                                             |
| `shifts`            | `code` unik, `day_of_week` 1–7 (CHECK), `start_time`/`end_time` `time` (CHECK end > start), `room`, `academic_period` |
| `shift_enrollments` | PK (user_id, academic_period), `shift_id` FK; idx shift_id                                             |
| `shift_assistants`  | PK (shift_id, user_id)                                                                                 |
| `announcements`     | `body` markdown, `shift_id` nullable (null = semua), `pinned`, `published_at` nullable (null = draf), `author_id`; idx published_at desc |
| `files`             | `storage_key` unik, `original_name`, `mime`, `size_bytes`, `sha256`, `uploaded_by`                     |
| `modules`           | `slug` unik, `order_no`, `material_file_id` FK nullable, `open_at`, `deadline_at` (CHECK > open_at), `late_policy` LOCK/ALLOW_LATE, `late_until` (CHECK: wajib & > deadline bila ALLOW_LATE, null bila LOCK), `ta_allow_file`/`ta_allow_github` (CHECK minimal satu), `ta_max_size_mb`, `is_published`, `academic_period`; unik (academic_period, order_no) |
| `ta_submissions`    | unik (module_id, user_id), `kind` FILE/GITHUB, CHECK tepat satu dari `file_id`/`github_url` sesuai kind, `is_late`, `revision`; idx (module_id, submitted_at). FK modul `RESTRICT` |
| `ta_grades`         | PK = `submission_id`, `score` CHECK 0..100, `feedback`, `graded_by`                                     |
| `tests`             | `module_id` unik, `duration_minutes` > 0, `max_violations` ≥ 1 (default 3), shuffle, `question_count`, `show_result` NEVER/AFTER_SUBMIT/AFTER_CLOSE |
| `test_windows`      | unik (test_id, shift_id), CHECK close_at > open_at                                                     |
| `questions`         | `type` MCQ/SHORT/CODE, `prompt` markdown, `code_snippet`, `points`, `order_no`, `is_active`; idx (test_id, is_active) |
| `question_options`  | `text`, `is_correct`, `order_no`                                                                       |
| `question_keys`     | PK question_id, `accepted_answers` jsonb, `match_mode` EXACT/TRIM_CASE_INSENSITIVE/IGNORE_WHITESPACE/REGEX |
| `exam_sessions`     | unik (test_id, user_id), `status`, `question_order`/`option_order` jsonb, `started_at`, `expires_at`, `submitted_at`, `submit_reason`, `violation_count`, `score`, `max_score`, `last_heartbeat_at`, `client_info`; idx (test_id, status); **partial idx** (expires_at) WHERE status IN ('IN_PROGRESS','SUSPENDED'); CHECK konsistensi status ↔ submitted_at/submit_reason |
| `exam_answers`      | PK (session_id, question_id), `selected_option_id`, `text_answer`, `client_seq`, `saved_at`, `is_correct`, `points_awarded` |
| `proctor_events`    | `id` bigserial, `session_id` FK cascade, `type` (16 jenis), `is_violation`, `counted`, `description`, `client_ts`, `server_ts`, `metadata`; idx (session_id, server_ts) |
| `admin_audit_logs`  | `actor_id`, `action`, `entity`, `entity_id`, `before`/`after` jsonb, `created_at`                      |

## 5. Status modul (dihitung server)

```
now <  open_at                → Belum dibuka   (deskripsi & materi disembunyikan)
open_at <= now < deadline_at  → Dibuka
now >= deadline_at            → Lewat deadline (ALLOW_LATE: pengumpulan terlambat masih
                                                diterima sampai late_until, ditandai is_late)
```

## 6. Mesin status ujian (Tahap 4)

```
                 POST /start (dalam test_window shift-nya)
 (tanpa baris) ─────────────────────────────────────────▶ IN_PROGRESS
  "Belum Mulai"                                            │   ▲
                                         screen share stop │   │ screen share resume
                                                           ▼   │
                                                         SUSPENDED
                                    (timer TETAP berjalan; expires_at tidak berubah)

 Dari IN_PROGRESS atau SUSPENDED:
   ├─ submit manual                                  → SUBMITTED             (reason MANUAL)
   ├─ now >= expires_at (auto submit)                → EXPIRED               (reason TIMEOUT)
   └─ violation_count >= max_violations (force)      → FLAGGED_DISQUALIFIED  (reason VIOLATION_LIMIT)
 Admin dapat memaksa submit (reason ADMIN) atau reset (event ADMIN_RESET).
 SUBMITTED / EXPIRED / FLAGGED_DISQUALIFIED adalah status akhir.
```

Aturan pemrosesan:

- `expires_at = started_at + duration_minutes` (dibatasi `close_at` window), ditetapkan saat start
  dan tidak pernah diperpanjang oleh SUSPENDED.
- Setiap event proctoring diproses **di server dalam satu transaksi** dengan
  `SELECT … FROM exam_sessions WHERE id = $1 FOR UPDATE` agar penghitungan pelanggaran tidak balapan.
- Event pelanggaran dengan jenis sama dalam ≤ 2 detik dari event sebelumnya disimpan dengan
  `counted = false` (duplikat, misalnya `WINDOW_BLUR` + `TAB_HIDDEN` dari satu aksi).
- Bila setelah increment `violation_count >= max_violations` → force submit (`FORCE_SUBMIT` dicatat)
  dengan status `FLAGGED_DISQUALIFIED`.
- Setiap request (save jawaban, heartbeat, event) terlebih dahulu memeriksa `now >= expires_at`;
  bila lewat → auto submit `EXPIRED`. Sweeper berkala memakai partial index `expires_at`.
- Penyimpanan jawaban memakai `client_seq` monotonic; penulisan dengan seq lebih kecil diabaikan.

## 7. Desain antarmuka

Tampilan teknis untuk lab robotika: deep slate + satu aksen sinyal **teal**, motif grid halus
(kertas milimeter/PCB) hanya di latar login, header kartu shift, dan halaman error. Tema terang/gelap
via variabel CSS (mengikuti preferensi sistem, toggle 3 posisi). Badge status: *Belum dibuka*
(outline netral), *Dibuka* (teal), *Lewat deadline* (merah lembut). Semua teks UI berbahasa Indonesia.
