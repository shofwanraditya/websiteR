import { z } from "zod";

// Skema bersama klien & server untuk Exam Engine. Semua payload dari klien
// divalidasi ulang di server; id selalu diverifikasi kepemilikannya di service.

export const TEXT_ANSWER_MAX = 10_000;

/** Satu auto-save jawaban. clientSeq monotonic menolak penyimpanan basi. */
export const answerSaveSchema = z
  .object({
    questionId: z.uuid(),
    selectedOptionId: z.uuid().nullable().default(null),
    textAnswer: z.string().max(TEXT_ANSWER_MAX).nullable().default(null),
    clientSeq: z.number().int().min(0),
  })
  .refine((a) => a.selectedOptionId === null || a.textAnswer === null, {
    error: "Jawaban hanya boleh salah satu: opsi atau teks.",
  });
export type AnswerSaveInput = z.output<typeof answerSaveSchema>;

export const PROCTOR_EVENT_TYPES = [
  "SCREEN_SHARE_STOPPED",
  "TAB_HIDDEN",
  "WINDOW_BLUR",
  "FULLSCREEN_EXIT",
  "COPY",
  "PASTE",
  "CUT",
  "CONTEXT_MENU",
  "DEVTOOLS_SHORTCUT",
  "WRONG_DISPLAY_SURFACE",
  "SCREEN_SHARE_RESUMED",
  "FULLSCREEN_ENTER",
] as const;

/** Tipe event yang boleh dilaporkan dari klien (bukan event server-only). */
export const proctorEventSchema = z.object({
  type: z.enum(PROCTOR_EVENT_TYPES),
  clientTs: z.coerce.date().optional(),
  description: z.string().max(500).default(""),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type ProctorEventInput = z.output<typeof proctorEventSchema>;

export const heartbeatSchema = z.object({
  displaySurface: z.string().max(32).optional(),
  shareActive: z.boolean().optional(),
  fullscreen: z.boolean().optional(),
});
export type HeartbeatInput = z.output<typeof heartbeatSchema>;
