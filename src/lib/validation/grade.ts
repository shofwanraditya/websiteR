import { z } from "zod";

export const FEEDBACK_MAX = 5000;

/** Nilai TA: bilangan bulat 0–100. String seperti "85.5", "1e2", "+5" ditolak. */
export const scoreSchema = z
  .string({ error: "Nilai wajib diisi" })
  .trim()
  .regex(/^\d{1,3}$/, "Nilai harus bilangan bulat 0–100")
  .transform(Number)
  .refine((n) => n >= 0 && n <= 100, "Nilai harus di antara 0 dan 100");

export const gradeInputSchema = z.object({
  score: scoreSchema,
  feedback: z.string().trim().max(FEEDBACK_MAX, `Feedback maksimal ${FEEDBACK_MAX} karakter`).default(""),
  revision: z.coerce.number().int().min(1),
});

export type GradeInput = z.output<typeof gradeInputSchema>;
