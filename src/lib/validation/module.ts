import { z } from "zod";

import { jakartaLocalToUtc } from "@/lib/datetime";

/** datetime-local WIB → Date UTC */
const jakartaDateTime = (label: string) =>
  z
    .string({ error: `${label} wajib diisi` })
    .trim()
    .min(1, `${label} wajib diisi`)
    .transform((value, ctx) => {
      const date = jakartaLocalToUtc(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: `${label} tidak valid` });
        return z.NEVER;
      }
      return date;
    });

const optionalJakartaDateTime = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value, ctx) => {
      if (!value) return null;
      const date = jakartaLocalToUtc(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: `${label} tidak valid` });
        return z.NEVER;
      }
      return date;
    });

export const ACADEMIC_PERIOD_RE = /^\d{4}\/\d{4}-[12]$/;

export const moduleInputSchema = z
  .object({
    orderNo: z.coerce
      .number({ error: "Nomor urut harus angka" })
      .int("Nomor urut harus bilangan bulat")
      .min(1, "Minimal 1")
      .max(99, "Maksimal 99"),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, "Slug minimal 2 karakter")
      .max(80, "Slug maksimal 80 karakter")
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug hanya huruf kecil, angka, dan tanda hubung"),
    title: z.string().trim().min(3, "Judul minimal 3 karakter").max(200, "Judul maksimal 200 karakter"),
    description: z.string().trim().max(20000, "Deskripsi terlalu panjang").default(""),
    openAt: jakartaDateTime("Waktu buka"),
    deadlineAt: jakartaDateTime("Deadline"),
    latePolicy: z.enum(["LOCK", "ALLOW_LATE"], { error: "Kebijakan keterlambatan tidak valid" }),
    lateUntil: optionalJakartaDateTime("Batas terlambat"),
    taAllowFile: z.boolean(),
    taAllowGithub: z.boolean(),
    taMaxSizeMb: z.coerce
      .number({ error: "Ukuran maksimum harus angka" })
      .int("Harus bilangan bulat")
      .min(1, "Minimal 1 MB")
      .max(100, "Maksimal 100 MB"),
    isPublished: z.boolean(),
    academicPeriod: z
      .string()
      .trim()
      .regex(ACADEMIC_PERIOD_RE, "Format periode: 2026/2027-1"),
  })
  .superRefine((v, ctx) => {
    if (v.deadlineAt.getTime() <= v.openAt.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["deadlineAt"],
        message: "Deadline harus setelah waktu buka",
      });
    }
    if (v.latePolicy === "ALLOW_LATE") {
      if (!v.lateUntil) {
        ctx.addIssue({
          code: "custom",
          path: ["lateUntil"],
          message: "Batas terlambat wajib diisi bila keterlambatan diizinkan",
        });
      } else if (v.lateUntil.getTime() <= v.deadlineAt.getTime()) {
        ctx.addIssue({
          code: "custom",
          path: ["lateUntil"],
          message: "Batas terlambat harus setelah deadline",
        });
      }
    }
    if (!v.taAllowFile && !v.taAllowGithub) {
      ctx.addIssue({
        code: "custom",
        path: ["taAllowFile"],
        message: "Minimal satu metode pengumpulan TA harus diizinkan",
      });
    }
  })
  .transform((v) => ({
    ...v,
    // late_until hanya bermakna untuk ALLOW_LATE (sesuai CHECK di DB)
    lateUntil: v.latePolicy === "ALLOW_LATE" ? v.lateUntil : null,
  }));

export type ModuleInput = z.output<typeof moduleInputSchema>;

/** Ubah FormData form modul menjadi objek mentah untuk divalidasi. */
export function moduleFormDataToRaw(fd: FormData) {
  const str = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v : undefined;
  };
  return {
    orderNo: str("orderNo"),
    slug: str("slug"),
    title: str("title"),
    description: str("description") ?? "",
    openAt: str("openAt"),
    deadlineAt: str("deadlineAt"),
    latePolicy: str("latePolicy"),
    lateUntil: str("lateUntil"),
    // Kebijakan lab: Tugas Awal hanya berupa PDF. Kolom DB dipertahankan,
    // tetapi selalu diisi "file saja" dan tidak ditampilkan di UI.
    taAllowFile: true,
    taAllowGithub: false,
    taMaxSizeMb: str("taMaxSizeMb"),
    isPublished: fd.get("isPublished") === "on",
    academicPeriod: str("academicPeriod"),
  };
}

export const moduleIdSchema = z.uuid("ID modul tidak valid");
