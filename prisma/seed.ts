// Seed data DEV ONLY. Menghapus seluruh data lalu mengisi ulang.
// Jalankan: pnpm db:seed

import "dotenv/config";

import { createHash, randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient, type Role } from "../src/generated/prisma/client";

if (process.env.NODE_ENV === "production") {
  console.error("Seed tidak boleh dijalankan di production.");
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
const PERIOD = process.env.ACTIVE_ACADEMIC_PERIOD ?? "2026/2027-1";
const DAY = 24 * 60 * 60 * 1000;

const ARGON2 = { algorithm: 2, memoryCost: 19456, timeCost: 2, outputLen: 32, parallelism: 1 } as const;

const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);

/** PDF 1 halaman minimal yang valid. */
function samplePdf(title: string): Uint8Array {
  const text = title.replace(/[()\\]/g, "");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const stream = `BT /F1 20 Tf 72 760 Td (${text}) Tj ET`;
  objects[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

async function storeBlob(bytes: Uint8Array) {
  const key = randomBytes(24).toString("hex");
  const dir = path.join(UPLOAD_DIR, key.slice(0, 2));
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, key), bytes, { flag: "wx" });
  return { key, sha256: createHash("sha256").update(bytes).digest("hex"), size: bytes.byteLength };
}

async function wipe() {
  const files = await db.file.findMany({ select: { storageKey: true } });
  for (const f of files) {
    await rm(path.join(UPLOAD_DIR, f.storageKey.slice(0, 2), f.storageKey), { force: true });
  }
  await db.proctorEvent.deleteMany();
  await db.examAnswer.deleteMany();
  await db.examSession.deleteMany();
  await db.questionKey.deleteMany();
  await db.questionOption.deleteMany();
  await db.question.deleteMany();
  await db.testWindow.deleteMany();
  await db.test.deleteMany();
  await db.taGrade.deleteMany();
  await db.taSubmission.deleteMany();
  await db.module.deleteMany();
  await db.file.deleteMany();
  await db.announcement.deleteMany();
  await db.shiftAssistant.deleteMany();
  await db.shiftEnrollment.deleteMany();
  await db.shift.deleteMany();
  await db.adminAuditLog.deleteMany();
  await db.loginAttempt.deleteMany();
  await db.authSession.deleteMany();
  await db.user.deleteMany();
}

async function main() {
  await wipe();

  const [adminHash, asistenHash, praktikanHash] = await Promise.all([
    hash("Admin#RnEST2026", ARGON2),
    hash("Asisten#2026", ARGON2),
    hash("Praktikan#2026", ARGON2),
  ]);

  const mkUser = (data: { name: string; email: string; role: Role; nim?: string; passwordHash: string }) =>
    db.user.create({ data: { ...data, email: data.email.toLowerCase() } });

  const admin = await mkUser({
    name: "Admin Lab RnEST",
    email: "admin@rnest.lab",
    role: "ADMIN",
    passwordHash: adminHash,
  });
  const asisten1 = await mkUser({
    name: "Raka Pratama",
    email: "asisten1@rnest.lab",
    nim: "1101200101",
    role: "ASISTEN",
    passwordHash: asistenHash,
  });
  const asisten2 = await mkUser({
    name: "Nadia Putri",
    email: "asisten2@rnest.lab",
    nim: "1101200102",
    role: "ASISTEN",
    passwordHash: asistenHash,
  });

  const praktikanNames = [
    "Andi Saputra",
    "Bunga Lestari",
    "Cahyo Nugroho",
    "Dewi Anggraini",
    "Eko Firmansyah",
    "Fitri Handayani",
  ];
  const praktikan = [];
  for (const [i, name] of praktikanNames.entries()) {
    const nim = `11012200${String(i + 1).padStart(2, "0")}`;
    praktikan.push(
      await mkUser({
        name,
        nim,
        email: `${nim}@student.rnest.lab`,
        role: "PRAKTIKAN",
        passwordHash: praktikanHash,
      }),
    );
  }

  const shiftA = await db.shift.create({
    data: {
      code: "SHIFT-A",
      name: "Shift A — Senin Pagi",
      dayOfWeek: 1,
      startTime: time("07:30"),
      endTime: time("10:30"),
      room: "Lab RnEST 1 (Gd. N-203)",
      academicPeriod: PERIOD,
    },
  });
  const shiftB = await db.shift.create({
    data: {
      code: "SHIFT-B",
      name: "Shift B — Kamis Siang",
      dayOfWeek: 4,
      startTime: time("13:00"),
      endTime: time("16:00"),
      room: "Lab RnEST 2 (Gd. N-204)",
      academicPeriod: PERIOD,
    },
  });

  await db.shiftAssistant.createMany({
    data: [
      { shiftId: shiftA.id, userId: asisten1.id },
      { shiftId: shiftB.id, userId: asisten2.id },
    ],
  });
  await db.shiftEnrollment.createMany({
    data: praktikan.map((p, i) => ({
      userId: p.id,
      academicPeriod: PERIOD,
      shiftId: i < 3 ? shiftA.id : shiftB.id,
    })),
  });

  const now = Date.now();
  await db.announcement.createMany({
    data: [
      {
        title: "Selamat datang di Praktikum RnEST",
        body: "Silakan unduh materi tiap modul sebelum praktikum dimulai.\nBawa board dan kabel USB masing-masing.",
        pinned: true,
        publishedAt: new Date(now - 5 * DAY),
        authorId: admin.id,
      },
      {
        title: "Shift A: ruangan pindah sementara",
        body: "Minggu ini Shift A menggunakan Lab RnEST 2 karena perawatan peralatan.",
        shiftId: shiftA.id,
        publishedAt: new Date(now - 1 * DAY),
        authorId: asisten1.id,
      },
      {
        title: "Draf: jadwal ujian akhir",
        body: "Belum terbit.",
        publishedAt: null,
        authorId: admin.id,
      },
    ],
  });

  const pdf = samplePdf("Modul 2 - Interrupt dan Timer pada Mikrokontroler");
  const blob = await storeBlob(pdf);
  const material = await db.file.create({
    data: {
      storageKey: blob.key,
      originalName: "Modul-02-Interrupt-Timer.pdf",
      mime: "application/pdf",
      sizeBytes: blob.size,
      sha256: blob.sha256,
      uploadedBy: asisten1.id,
    },
  });

  await db.module.create({
    data: {
      orderNo: 1,
      slug: "modul-1-gpio",
      title: "GPIO & Digital I/O",
      description: "Pengenalan GPIO, pull-up/pull-down, dan debouncing tombol.",
      openAt: new Date(now - 14 * DAY),
      deadlineAt: new Date(now - 7 * DAY),
      latePolicy: "LOCK",
      isPublished: true,
      academicPeriod: PERIOD,
    },
  });
  await db.module.create({
    data: {
      orderNo: 2,
      slug: "modul-2-interrupt-timer",
      title: "Interrupt & Timer",
      description:
        "External interrupt, timer overflow, dan PWM sederhana.\nTA: buat pengendali LED berbasis timer.",
      materialFileId: material.id,
      openAt: new Date(now - 2 * DAY),
      deadlineAt: new Date(now + 5 * DAY),
      latePolicy: "ALLOW_LATE",
      lateUntil: new Date(now + 7 * DAY),
      isPublished: true,
      academicPeriod: PERIOD,
    },
  });
  await db.module.create({
    data: {
      orderNo: 3,
      slug: "modul-3-uart-i2c",
      title: "Komunikasi Serial: UART & I²C",
      description: "Protokol UART, I²C, dan pembacaan sensor IMU.",
      openAt: new Date(now + 7 * DAY),
      deadlineAt: new Date(now + 14 * DAY),
      latePolicy: "LOCK",
      isPublished: true,
      academicPeriod: PERIOD,
    },
  });

  console.log(
    `Seed selesai: 1 admin, 2 asisten, ${praktikan.length} praktikan, 2 shift, 3 pengumuman (1 draf), 3 modul.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
