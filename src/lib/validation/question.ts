import { z } from "zod";

import { jakartaLocalToUtc } from "@/lib/datetime";

// Validasi authoring Tes Awal (konfigurasi tes, soal, kunci). Dipakai bersama
// klien & server.

export const QUESTION_TYPES = ["MCQ", "SHORT", "CODE"] as const;
export const MATCH_MODES = ["EXACT", "TRIM_CASE_INSENSITIVE", "IGNORE_WHITESPACE", "REGEX"] as const;
export const SHOW_RESULTS = ["NEVER", "AFTER_SUBMIT", "AFTER_CLOSE"] as const;

export const OPTION_MIN = 2;
export const OPTION_MAX = 8;
export const PROMPT_MAX = 5000;
export const ACCEPTED_MAX = 20;

export const testConfigSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(200, "Judul maksimal 200 karakter"),
  durationMinutes: z.coerce
    .number({ error: "Durasi harus angka" })
    .int("Harus bilangan bulat")
    .min(1, "Minimal 1 menit")
    .max(600, "Maksimal 600 menit"),
  maxViolations: z.coerce
    .number({ error: "Batas pelanggaran harus angka" })
    .int("Harus bilangan bulat")
    .min(1, "Minimal 1")
    .max(50, "Maksimal 50")
    .default(3),
  shuffleQuestions: z.boolean().default(true),
  shuffleOptions: z.boolean().default(true),
  questionCount: z.coerce
    .number()
    .int("Harus bilangan bulat")
    .positive("Harus lebih dari 0")
    .nullable()
    .default(null),
  showResult: z.enum(SHOW_RESULTS).default("AFTER_CLOSE"),
});
export type TestConfigInput = z.output<typeof testConfigSchema>;

const optionSchema = z.object({
  text: z.string().trim().min(1, "Teks opsi wajib diisi").max(1000, "Maksimal 1000 karakter"),
  isCorrect: z.boolean().default(false),
});

export const questionInputSchema = z
  .object({
    type: z.enum(QUESTION_TYPES, { error: "Tipe soal tidak valid" }),
    prompt: z.string().trim().min(1, "Pertanyaan wajib diisi").max(PROMPT_MAX, `Maksimal ${PROMPT_MAX} karakter`),
    points: z.coerce
      .number({ error: "Poin harus angka" })
      .int("Harus bilangan bulat")
      .min(0, "Minimal 0")
      .max(1000, "Maksimal 1000")
      .default(1),
    codeSnippet: z.string().max(10000, "Potongan kode terlalu panjang").trim().nullable().default(null),
    codeLanguage: z.string().trim().max(32).nullable().default(null),
    options: z.array(optionSchema).max(OPTION_MAX, `Maksimal ${OPTION_MAX} opsi`).default([]),
    acceptedAnswers: z
      .array(z.string().trim().min(1))
      .max(ACCEPTED_MAX, `Maksimal ${ACCEPTED_MAX} kunci`)
      .default([]),
    matchMode: z.enum(MATCH_MODES).default("TRIM_CASE_INSENSITIVE"),
  })
  .superRefine((q, ctx) => {
    if (q.type === "MCQ") {
      if (q.options.length < OPTION_MIN) {
        ctx.addIssue({ code: "custom", path: ["options"], message: `Minimal ${OPTION_MIN} opsi` });
      } else if (q.options.filter((o) => o.isCorrect).length !== 1) {
        ctx.addIssue({ code: "custom", path: ["options"], message: "Tepat satu opsi harus ditandai benar" });
      }
    } else if (q.acceptedAnswers.length < 1) {
      ctx.addIssue({ code: "custom", path: ["acceptedAnswers"], message: "Minimal satu kunci jawaban" });
    }
    if (q.matchMode === "REGEX" && q.type !== "MCQ") {
      for (const [i, a] of q.acceptedAnswers.entries()) {
        try {
          new RegExp(a);
        } catch {
          ctx.addIssue({ code: "custom", path: ["acceptedAnswers", i], message: "Pola regex tidak valid" });
        }
      }
    }
  });
export type QuestionInput = z.output<typeof questionInputSchema>;

export const testIdSchema = z.uuid("ID tes tidak valid");
export const questionIdSchema = z.uuid("ID soal tidak valid");

// Jendela waktu Tes Awal per shift (test_windows).
const jakartaDateTime = (label: string) =>
  z
    .string({ error: `${label} wajib diisi` })
    .trim()
    .min(1, `${label} wajib diisi`)
    .transform((value, ctx) => {
      const d = jakartaLocalToUtc(value);
      if (!d) {
        ctx.addIssue({ code: "custom", message: `${label} tidak valid` });
        return z.NEVER;
      }
      return d;
    });

export const testWindowSchema = z
  .object({
    shiftId: z.uuid(),
    openAt: jakartaDateTime("Waktu buka"),
    closeAt: jakartaDateTime("Waktu tutup"),
  })
  .refine((w) => w.closeAt.getTime() > w.openAt.getTime(), {
    path: ["closeAt"],
    message: "Waktu tutup harus setelah waktu buka",
  });
export type TestWindowInput = z.output<typeof testWindowSchema>;

export const testWindowsSchema = z.array(testWindowSchema).max(50);
