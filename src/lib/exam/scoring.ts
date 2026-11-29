// Penilaian otomatis Tes Awal (murni). Kunci jawaban tak pernah menyentuh klien
// sebelum ujian selesai; penilaian terjadi di server saat submit.

import type { MatchMode } from "@/generated/prisma/client";

/** Cocokkan jawaban teks (SHORT/CODE) terhadap daftar kunci sesuai mode. */
export function matchText(answer: string, accepted: readonly string[], mode: MatchMode): boolean {
  switch (mode) {
    case "EXACT":
      return accepted.some((a) => a === answer);
    case "TRIM_CASE_INSENSITIVE": {
      const n = answer.trim().toLowerCase();
      return accepted.some((a) => a.trim().toLowerCase() === n);
    }
    case "IGNORE_WHITESPACE": {
      const strip = (x: string) => x.replace(/\s+/g, "").toLowerCase();
      const n = strip(answer);
      return accepted.some((a) => strip(a) === n);
    }
    case "REGEX":
      return accepted.some((a) => {
        try {
          return new RegExp(a).test(answer);
        } catch {
          return false; // pola tak valid -> tidak cocok (asisten yang bertanggung jawab)
        }
      });
    default:
      return false;
  }
}

export type GradableQuestion =
  | { id: string; type: "MCQ"; points: number; correctOptionId: string | null }
  | { id: string; type: "SHORT" | "CODE"; points: number; acceptedAnswers: string[]; matchMode: MatchMode };

export type GradableAnswer = { selectedOptionId: string | null; textAnswer: string | null } | null | undefined;

export type AnswerResult = { isCorrect: boolean; pointsAwarded: number };

export function gradeAnswer(q: GradableQuestion, a: GradableAnswer): AnswerResult {
  if (q.type === "MCQ") {
    const correct = q.correctOptionId != null && a?.selectedOptionId === q.correctOptionId;
    return { isCorrect: correct, pointsAwarded: correct ? q.points : 0 };
  }
  const text = a?.textAnswer ?? "";
  if (q.acceptedAnswers.length === 0 || text.trim() === "") {
    return { isCorrect: false, pointsAwarded: 0 };
  }
  const correct = matchText(text, q.acceptedAnswers, q.matchMode);
  return { isCorrect: correct, pointsAwarded: correct ? q.points : 0 };
}

export type ExamGrade = {
  score: number;
  maxScore: number;
  perQuestion: Array<{ questionId: string; isCorrect: boolean; pointsAwarded: number }>;
};

/** Nilai seluruh sesi. Soal tanpa jawaban dianggap kosong (0 poin). */
export function gradeExam(
  questions: readonly GradableQuestion[],
  answersByQuestion: Record<string, GradableAnswer>,
): ExamGrade {
  let score = 0;
  let maxScore = 0;
  const perQuestion = questions.map((q) => {
    maxScore += q.points;
    const r = gradeAnswer(q, answersByQuestion[q.id]);
    score += r.pointsAwarded;
    return { questionId: q.id, isCorrect: r.isCorrect, pointsAwarded: r.pointsAwarded };
  });
  return { score, maxScore, perQuestion };
}
