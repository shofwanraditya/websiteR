// Seed data DEV ONLY. Menghapus seluruh data lalu mengisi ulang.
// Jalankan: pnpm db:seed

import "dotenv/config";

import { rm } from "node:fs/promises";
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

  // Modul Praktikum Teknik Digital 2026 — Lab RnEST.
  // Materi PDF belum dilampirkan; diunggah asisten lewat UI.
  await db.module.createMany({
    data: [
      {
        orderNo: 1,
        slug: "modul-1-pengenalan-ic-74xx-fpga-verilog",
        title: "Modul 1 — Pengenalan IC Rangkaian Logika 74XX, FPGA, dan Verilog HDL",
        description:
          "Pengenalan gerbang logika seri IC 74XX, dasar aljabar Boolean, Sum of Product/Minterm, dan metode K-Map. Pengenalan FPGA (kelebihan, sifat, aplikasi) dan board DE1-SoC. Dasar Verilog HDL pada tingkat gate, dataflow, dan behavioral.",
        openAt: new Date(now - 7 * DAY),
        deadlineAt: new Date(now + 5 * DAY),
        latePolicy: "ALLOW_LATE",
        lateUntil: new Date(now + 7 * DAY),
        isPublished: true,
        academicPeriod: PERIOD,
      },
      {
        orderNo: 2,
        slug: "modul-2-rangkaian-kombinasional-aplikatif",
        title: "Modul 2 — Rangkaian Kombinasional Aplikatif",
        description:
          "Rangkaian kombinasional aplikatif: Multiplexer (termasuk MUX 4x1 dan tabel kebenaran) dan Shannon Expansion, beserta implementasinya di Verilog.",
        openAt: new Date(now - 2 * DAY),
        deadlineAt: new Date(now + 9 * DAY),
        latePolicy: "LOCK",
        isPublished: true,
        academicPeriod: PERIOD,
      },
      {
        orderNo: 3,
        slug: "modul-3-rangkaian-sekuensial-sinkron",
        title: "Modul 3 — Rangkaian Sekuensial Sinkron",
        description:
          "Rangkaian sekuensial sinkron: Flip-Flop (RS, D, JK, T) dan tabel kebenarannya, Register (shift register serial-to-parallel), dan Counter (sinkron & asinkron) dengan JK Flip-Flop.",
        openAt: new Date(now + 7 * DAY),
        deadlineAt: new Date(now + 14 * DAY),
        latePolicy: "ALLOW_LATE",
        lateUntil: new Date(now + 16 * DAY),
        isPublished: true,
        academicPeriod: PERIOD,
      },
      {
        orderNo: 4,
        slug: "modul-4-state-diagram-traffic-light",
        title: "Modul 4 — State Diagram dan Traffic Light Simulation",
        description:
          "State Diagram dan Finite State Machine: model Mealy (detektor sekuensial) dan model Moore (simulasi traffic light), dari diagram state sampai implementasi.",
        openAt: new Date(now + 14 * DAY),
        deadlineAt: new Date(now + 21 * DAY),
        latePolicy: "LOCK",
        isPublished: true,
        academicPeriod: PERIOD,
      },
    ],
  });

  console.log(
    `Seed selesai: 1 admin, 2 asisten, ${praktikan.length} praktikan, 2 shift, 3 pengumuman (1 draf), 4 modul.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
