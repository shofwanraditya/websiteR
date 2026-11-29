# PRD — Portal Praktikum Laboratorium RnEST

Versi 1.0 · 2026-11-29 · Owner: elego

## 1. Latar belakang

Laboratorium **Robotics and Embedded System Technology (RnEST)**, Fakultas Teknik Elektro, Telkom University (TULT 14.04). Praktikum dijalankan tiap semester dengan beberapa shift per minggu, dan tiap mata praktikum memiliki beberapa modul. Saat ini pengumpulan Tugas Awal, pengawasan Tes Awal, dan rekap nilai dilakukan manual lewat Google Form, Line, dan Excel. Prosesnya rawan telat, nilai hilang, dan pengawasan Tes Awal tidak objektif.

## 2. Tujuan

1. Memberi praktikan satu portal untuk melihat modul, mengumpulkan Tugas Awal, mengerjakan Tes Awal yang diawasi (proctored), dan melihat nilainya.
2. Memberi asisten tempat mengelola modul, menilai Tugas Awal, membuat soal Tes Awal, memantau ujian secara real-time, dan mengekspor rekap nilai.
3. Membuat pelanggaran saat Tes Awal terdeteksi otomatis dan tercatat sebagai bukti.

## 3. Lingkup (MVP = Tahap 1–5)

**Di dalam lingkup:**
- Login NIM/email institusi + password, RBAC Praktikan/Asisten/Admin.
- Pengumuman, jadwal shift, dan daftar modul.
- Pengumpulan Tugas Awal berupa **PDF** sebelum deadline (lihat kebijakan telat di 5.3).
- Penilaian Tugas Awal oleh asisten (skor 0–100 + feedback), split-screen preview PDF.
- Bank soal Tes Awal (pilihan ganda + isian singkat/kode), jadwal per shift.
- Exam Engine dengan **timer server-authoritative**, auto-save jawaban, acak soal & opsi.
- Pre-Test Agreement + **wajib screen share seluruh layar** + fullscreen.
- Deteksi real-time pelanggaran (lihat 5.4) dan pencatatan ke audit log.
- Auto force-submit bila pelanggaran melewati batas.
- Dashboard monitoring asisten + ekspor rekap nilai (CSV/XLSX).

**Di luar lingkup MVP** (ditunda):
- Emulator rangkaian/Verilog di portal (Velxio / DigitalJS).
- Diskusi/forum dalam portal.
- Rekaman layar praktikan (sekarang hanya status aktif/tidak).
- Login via SSO kampus.
- Mobile app.

## 4. Pengguna dan peran

| Peran | Siapa | Akses utama |
|---|---|---|
| **Praktikan** | Mahasiswa yang terdaftar di shift | Dashboard, modul, upload TA, Tes Awal, nilai pribadi |
| **Asisten** | Asisten lab (contoh: Koordinator Muhamad Kevin, dll) | Kelola modul & pengumuman, nilai TA, bank soal, monitoring ujian, ekspor nilai |
| **Admin** | PIC Dosen (Fairuz Azmi) dan super-user | Semua hak asisten + kelola akun & shift |

Login pakai **NIM atau email institusi** (`@…telkomuniversity.ac.id` atau sejenis) + password. Password di-hash Argon2id.

## 5. Kebutuhan fungsional

### 5.1 Autentikasi & RBAC
- Form login satu kolom (NIM atau email) + password. Error seragam (tidak membuka mana yang salah).
- Rate limit: 5 gagal / identifier / 15 menit.
- Session disimpan di DB, cookie `httpOnly; Secure; SameSite=Lax`, masa 7 hari sliding.
- Role check dilakukan **di server** pada tiap halaman, server action, dan API. Role salah → 403.

### 5.2 Modul & materi
- Asisten CRUD modul: judul, deskripsi, urutan, `open_at`, `deadline_at`, `late_policy` (`LOCK` / `ALLOW_LATE` + `late_until`), batas ukuran upload TA, materi PDF.
- Materi PDF: validasi magic bytes `%PDF`, maks 20 MB default, disajikan lewat `/api/files/[id]` (bukan direct URL).
- Praktikan hanya melihat modul yang `is_published` dan `now >= open_at`. Materi hanya bisa diunduh setelah modul dibuka.

### 5.3 Tugas Awal (TA)
- Format: **PDF** saja.
- Form upload hanya aktif bila modul dibuka dan belum lewat deadline, atau `ALLOW_LATE` dan belum lewat `late_until` (ditandai "Terlambat").
- Satu submission aktif per (modul, praktikan). Upload ulang sebelum deadline → `revision++`, file lama dihapus.
- Setelah dinilai, praktikan tidak bisa upload ulang kecuali asisten reset (tercatat di audit log).
- Semua validasi (deadline, late flag, ukuran, magic bytes, kepemilikan) di server.
- Rate limit upload: 10 kali / jam / (praktikan, modul).

### 5.4 Tes Awal — Exam Engine dengan proctoring
- Soal: pilihan ganda, isian singkat, atau potongan kode. Acak soal & acak urutan opsi per praktikan (opsional).
- Timer: `started_at` & `expires_at` disimpan di DB. Refresh halaman tetap meneruskan sisa waktu. Server pemutus akhir.
- Auto-save tiap jawaban dengan debounce; `client_seq` mencegah jawaban lama menimpa yang baru.
- **Pre-Test Agreement**: cek browser, centang aturan, aktifkan screen share + fullscreen.
- **Wajib screen share seluruh layar**: `getDisplayMedia` + `track.getSettings().displaySurface === 'monitor'`. Kalau bukan `monitor` → ditolak, minta pilih Entire Screen.
- **Fullscreen**: `requestFullscreen()`. Keluar fullscreen = pelanggaran.
- **Deteksi pelanggaran** (semua dikirim ke server; asisten yang menilai validitasnya, sistem yang mencatat):
  - Screen share berhenti (`track.onended`/`inactive`) → `SUSPENDED` + soal dikunci sampai share aktif lagi.
  - Pindah tab atau aplikasi (`visibilitychange`, `window.blur`).
  - Keluar fullscreen (`fullscreenchange`).
  - Copy/paste/cut, klik kanan (`contextmenu`), F12, Ctrl+Shift+I/J/C, Ctrl+U.
- **Server violation engine**: tiap event masuk transaksi dengan `SELECT … FOR UPDATE`; duplikat dalam 2 detik disimpan dengan `counted=false`. Bila `violation_count >= module.max_violations` (default 3, bisa diubah asisten) → **force submit** otomatis + status `FLAGGED_DISQUALIFIED`.
- Batasan browser: **Chrome/Edge desktop**. Firefox/Safari/HP tidak didukung untuk Tes Awal karena cek `displaySurface` tidak andal di sana.
- Satu attempt per praktikan per Tes Awal; asisten bisa reset (tercatat audit log).

### 5.5 Dashboard asisten & ekspor nilai
- Tabel monitoring per Tes Awal & shift: nama, NIM, status (`Belum Mulai`, `Sedang Mengerjakan`, `Selesai`, `Flagged / Didiskualifikasi`), sisa waktu, jumlah violation. Polling 5 detik.
- Modal detail audit log proctoring per praktikan.
- Ekspor rekap nilai gabungan (TA + Tes Awal) ke CSV dan XLSX.
- Semua perubahan nilai dan reset dicatat di `admin_audit_logs`.

### 5.6 Audit & notifikasi
- `admin_audit_logs` mencatat: CRUD modul, grading, reset submission, reset exam session.
- `proctor_events` mencatat tiap event ujian beserta waktu server.
- (Opsional kemudian) notifikasi pengumuman/deadline via email.

## 6. Kebutuhan non-fungsional

- **Kinerja**: hingga 60 praktikan bersamaan per Tes Awal, polling monitoring 5 detik. P95 respons < 300 ms di VPS sederhana.
- **Keamanan**: HTTPS wajib (Caddy + Let's Encrypt), header CSP / HSTS / X-Frame-Options / Referrer-Policy / `nosniff`. Kunci jawaban tidak pernah dikirim ke klien sebelum ujian selesai. Role dan user id selalu dari session, tidak pernah dari form.
- **Audit**: setiap aksi sensitif tercatat.
- **Portabilitas**: jalan di Windows (dev) dan Linux (prod) lewat Docker Compose.
- **Kompatibilitas browser**: portal umum berjalan di browser modern; Tes Awal **hanya Chrome/Edge desktop**.
- **Ketersediaan**: target 99% selama jam kuliah.
- **Bahasa**: seluruh UI berbahasa Indonesia.

## 7. Arsitektur singkat

- **Frontend + backend**: Next.js 16 (App Router, TS strict).
- **Database**: PostgreSQL 16 lewat Docker.
- **ORM**: Prisma 7.10.1 (pin; npm "latest" masih 8.0 RC).
- **Auth**: session DB-backed, Argon2id.
- **Validasi**: Zod skema bersama klien & server.
- **Storage**: interface `StorageDriver` dengan driver disk lokal (dev) & S3-compatible (prod).
- **Deploy**: Docker Compose (`app`, `db`, `caddy`).
- Skema DB 21 tabel sudah dibuat di Tahap 2, termasuk `exam_sessions`, `questions`, `question_options`, `question_keys`, `exam_answers`, `proctor_events`, `test_windows`.

## 8. Desain UI

Target: tampilan **portal akademis/laboratorium yang wajar**, bukan gaya marketing-AI.
- Default **light mode**. Dark mode tersedia (abu tenang, bukan near-black "premium").
- Warna: netral slate/abu; aksen **Telkom maroon** `#A3192B` untuk tombol utama dan status aktif.
- Tipografi: **Inter** untuk semua teks. **JetBrains Mono** hanya untuk NIM, timestamp, dan kode.
- Header teks biasa (Beranda, Modul, Tugas Awal, Nilai), login satu kolom, tabel flat dengan badge polos.
- Tanpa glow, gradient besar, maskot, atau label eyebrow mono (`// MEMBER ACCESS` dll).
- Logo: emblem gear "RnEST" dari PDF modul resmi.

## 9. Tahapan pengembangan

| Tahap | Isi | Status |
|---|---|---|
| 1 | Arsitektur & skema DB | Selesai |
| 2 | Setup, auth, RBAC, CRUD modul + upload materi | Selesai di `main` |
| 3 | Pengumpulan & penilaian TA (PDF saja) | Sedang dikerjakan |
| 4 | Exam Engine + proctoring Tes Awal | Belum |
| 5 | E2E Playwright, simulasi kecurangan, hardening HTTPS | Belum |

## 10. Yang di luar MVP tapi diusulkan kemudian

- **Emulator** di portal: Verilog (DigitalJS, paling pas untuk Modul 1–4) + Arduino (avr8js). Compile worker dibelakang antrean untuk tahan 30–60 praktikan paralel.
- **Snapshot layar berkala** (thumbnail) saat Tes Awal.
- **SSO kampus** / **notifikasi email**.
- **Portal mata praktikum lain** di luar Teknik Digital (saat ini modul yang di-seed mengikuti "Modul Praktikum Teknik Digital 2026").

## 11. Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Praktikan curang lewat perangkat kedua | Pengawasan asisten tetap wajib; sistem ini mencegah kecurangan umum, bukan menjaminnya mustahil. |
| Browser lain tidak mendukung `displaySurface` | Batasi Tes Awal ke Chrome/Edge desktop; informasikan di Pre-Test. |
| DB dev pernah di-reset tiap seed | `pnpm db:seed` memang menghapus lalu mengisi ulang; dipakai hanya di dev. Prod punya seed terpisah tanpa wipe. |
| Jaringan praktikan tidak stabil | Auto-save + heartbeat 15 detik + pemulihan sisa waktu dari server. |
| Tagihan GitHub Copilot/API untuk emulator | Emulator ditunda sampai inti selesai. |

## 12. Metrik keberhasilan

- 100% pengumpulan TA tercatat beserta waktunya (tidak ada "file hilang").
- 0 insiden kunci jawaban bocor dari respons API.
- < 1% ujian gagal karena sistem (bukan karena praktikan).
- Rata-rata waktu asisten menilai satu praktikan turun minimal 30% dibanding manual.
