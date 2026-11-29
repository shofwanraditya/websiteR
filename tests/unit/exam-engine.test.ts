import { describe, expect, it } from "vitest";

import { evaluateExamAccess, isActiveExam, isFinishedExam } from "@/lib/exam/access";
import { gradeAnswer, gradeExam, matchText, type GradableQuestion } from "@/lib/exam/scoring";
import { applyExamOrder, buildExamOrder, mulberry32, shuffled } from "@/lib/exam/shuffle";
import { computeExpiry, effectiveExpiry, isTimeUp, remainingMs } from "@/lib/exam/timer";
import { decideViolation, isViolation, reachedViolationLimit, suspendsExam } from "@/lib/exam/violations";
import { answerSaveSchema, proctorEventSchema } from "@/lib/validation/exam";

const win = { openAt: new Date("2026-12-01T01:00:00Z"), closeAt: new Date("2026-12-01T03:00:00Z") };

describe("evaluateExamAccess", () => {
  it("menolak sebelum publikasi / tanpa jendela", () => {
    expect(evaluateExamAccess({ isPublished: false, window: win, sessionStatus: null })).toEqual({ ok: false, reason: "NOT_PUBLISHED" });
    expect(evaluateExamAccess({ isPublished: true, window: null, sessionStatus: null })).toEqual({ ok: false, reason: "NO_WINDOW" });
  });
  it("menghormati batas jendela shift", () => {
    const facts = { isPublished: true, window: win, sessionStatus: null };
    expect(evaluateExamAccess(facts, new Date("2026-12-01T00:59:00Z"))).toEqual({ ok: false, reason: "NOT_OPEN" });
    expect(evaluateExamAccess(facts, new Date("2026-12-01T02:00:00Z"))).toEqual({ ok: true, mode: "start" });
    expect(evaluateExamAccess(facts, new Date("2026-12-01T03:00:00Z"))).toEqual({ ok: false, reason: "CLOSED" });
  });
  it("sesi aktif boleh dilanjutkan; sesi selesai ditolak apa pun jendelanya", () => {
    expect(evaluateExamAccess({ isPublished: true, window: null, sessionStatus: "IN_PROGRESS" }, new Date("2030-01-01T00:00:00Z"))).toEqual({ ok: true, mode: "resume" });
    expect(evaluateExamAccess({ isPublished: true, window: win, sessionStatus: "SUBMITTED" }, new Date("2026-12-01T02:00:00Z"))).toEqual({ ok: false, reason: "FINISHED" });
  });
  it("klasifikasi status", () => {
    expect(isActiveExam("IN_PROGRESS")).toBe(true);
    expect(isActiveExam("SUBMITTED")).toBe(false);
    expect(isFinishedExam("EXPIRED")).toBe(true);
    expect(isFinishedExam("SUSPENDED")).toBe(false);
  });
});

describe("timer", () => {
  const start = new Date("2026-12-01T01:00:00Z");
  it("computeExpiry = mulai + durasi menit", () => {
    expect(computeExpiry(start, 90).toISOString()).toBe("2026-12-01T02:30:00.000Z");
  });
  it("effectiveExpiry dibatasi penutupan jendela", () => {
    expect(effectiveExpiry(start, 90, win.closeAt).toISOString()).toBe("2026-12-01T02:30:00.000Z");
    expect(effectiveExpiry(start, 240, win.closeAt).toISOString()).toBe(win.closeAt.toISOString());
  });
  it("remainingMs & isTimeUp", () => {
    const exp = new Date("2026-12-01T02:00:00Z");
    expect(remainingMs(exp, new Date("2026-12-01T01:59:00Z"))).toBe(60000);
    expect(remainingMs(exp, new Date("2026-12-01T02:05:00Z"))).toBe(0);
    expect(isTimeUp(exp, new Date("2026-12-01T02:00:00Z"))).toBe(true);
  });
});

describe("shuffle", () => {
  it("shuffled adalah permutasi dan tak mengubah input", () => {
    const src = ["a", "b", "c", "d", "e"];
    const out = shuffled(src, mulberry32(42));
    expect(out).toHaveLength(5);
    expect([...out].sort()).toEqual([...src].sort());
    expect(src).toEqual(["a", "b", "c", "d", "e"]);
  });
  it("deterministik dengan seed yang sama", () => {
    expect(shuffled([1, 2, 3, 4, 5], mulberry32(7))).toEqual(shuffled([1, 2, 3, 4, 5], mulberry32(7)));
  });
  it("buildExamOrder menghormati flag dan questionCount", () => {
    const qs = [
      { id: "q1", optionIds: ["a", "b"] },
      { id: "q2", optionIds: [] },
      { id: "q3", optionIds: ["c", "d", "e"] },
    ];
    const noShuffle = buildExamOrder(qs, { shuffleQuestions: false, shuffleOptions: false, questionCount: null, rng: mulberry32(1) });
    expect(noShuffle.questionOrder).toEqual(["q1", "q2", "q3"]);
    expect(noShuffle.optionOrder).toEqual({ q1: ["a", "b"], q3: ["c", "d", "e"] });
    const limited = buildExamOrder(qs, { shuffleQuestions: false, shuffleOptions: false, questionCount: 2, rng: mulberry32(1) });
    expect(limited.questionOrder).toEqual(["q1", "q2"]);
    expect(limited.optionOrder).toEqual({ q1: ["a", "b"] });
  });
  it("applyExamOrder menyusun ulang dan mengabaikan id tak dikenal", () => {
    const questions = [{ id: "q1", prompt: "x" }, { id: "q2", prompt: "y" }];
    const options = { q1: [{ id: "a" }, { id: "b" }], q2: [{ id: "c" }] };
    const order = { questionOrder: ["q2", "q1", "ghost"], optionOrder: { q1: ["b", "a"] } };
    const out = applyExamOrder(questions, options, order);
    expect(out.map((q) => q.id)).toEqual(["q2", "q1"]);
    expect(out[1]!.options.map((o) => o.id)).toEqual(["b", "a"]);
    expect(out[0]!.options.map((o) => o.id)).toEqual(["c"]);
  });
});

describe("violations", () => {
  it("klasifikasi pelanggaran", () => {
    expect(isViolation("TAB_HIDDEN")).toBe(true);
    expect(isViolation("SESSION_STARTED")).toBe(false);
    expect(isViolation("SCREEN_SHARE_RESUMED")).toBe(false);
    expect(suspendsExam("SCREEN_SHARE_STOPPED")).toBe(true);
    expect(suspendsExam("TAB_HIDDEN")).toBe(false);
  });
  it("dedup per tipe dalam 2 detik -> counted=false", () => {
    expect(decideViolation("COPY", null, 1000)).toEqual({ isViolation: true, counted: true });
    expect(decideViolation("COPY", 1000, 2500)).toEqual({ isViolation: true, counted: false });
    expect(decideViolation("COPY", 1000, 3000)).toEqual({ isViolation: true, counted: true });
    expect(decideViolation("SESSION_STARTED", null, 1000)).toEqual({ isViolation: false, counted: false });
  });
  it("reachedViolationLimit", () => {
    expect(reachedViolationLimit(2, 3)).toBe(false);
    expect(reachedViolationLimit(3, 3)).toBe(true);
  });
});

describe("scoring", () => {
  it("matchText per mode", () => {
    expect(matchText("Hello", ["hello"], "EXACT")).toBe(false);
    expect(matchText(" Hello ", ["hello"], "TRIM_CASE_INSENSITIVE")).toBe(true);
    expect(matchText("a b\tc", ["abc"], "IGNORE_WHITESPACE")).toBe(true);
    expect(matchText("0b1010", ["^0b[01]+$"], "REGEX")).toBe(true);
    expect(matchText("x", ["("], "REGEX")).toBe(false);
  });
  it("gradeAnswer MCQ & teks", () => {
    const mcq: GradableQuestion = { id: "q1", type: "MCQ", points: 2, correctOptionId: "o1" };
    expect(gradeAnswer(mcq, { selectedOptionId: "o1", textAnswer: null })).toEqual({ isCorrect: true, pointsAwarded: 2 });
    expect(gradeAnswer(mcq, { selectedOptionId: "o2", textAnswer: null })).toEqual({ isCorrect: false, pointsAwarded: 0 });
    const short: GradableQuestion = { id: "q2", type: "SHORT", points: 3, acceptedAnswers: ["42"], matchMode: "EXACT" };
    expect(gradeAnswer(short, { selectedOptionId: null, textAnswer: "42" })).toEqual({ isCorrect: true, pointsAwarded: 3 });
    expect(gradeAnswer(short, null)).toEqual({ isCorrect: false, pointsAwarded: 0 });
    const unkeyed: GradableQuestion = { id: "q3", type: "CODE", points: 5, acceptedAnswers: [], matchMode: "EXACT" };
    expect(gradeAnswer(unkeyed, { selectedOptionId: null, textAnswer: "anything" })).toEqual({ isCorrect: false, pointsAwarded: 0 });
  });
  it("gradeExam menjumlah skor & maxScore", () => {
    const qs: GradableQuestion[] = [
      { id: "q1", type: "MCQ", points: 2, correctOptionId: "o1" },
      { id: "q2", type: "SHORT", points: 3, acceptedAnswers: ["ya"], matchMode: "TRIM_CASE_INSENSITIVE" },
    ];
    const g = gradeExam(qs, { q1: { selectedOptionId: "o1", textAnswer: null }, q2: { selectedOptionId: null, textAnswer: "YA" } });
    expect(g.score).toBe(5);
    expect(g.maxScore).toBe(5);
    expect(g.perQuestion).toHaveLength(2);
  });
});

describe("validation/exam", () => {
  const uuid = "11111111-1111-4111-8111-111111111111";
  const uuid2 = "22222222-2222-4222-8222-222222222222";
  it("answerSaveSchema menolak dua jenis jawaban sekaligus", () => {
    expect(answerSaveSchema.safeParse({ questionId: uuid, selectedOptionId: uuid2, clientSeq: 1 }).success).toBe(true);
    expect(answerSaveSchema.safeParse({ questionId: uuid, textAnswer: "x", clientSeq: 1 }).success).toBe(true);
    expect(answerSaveSchema.safeParse({ questionId: uuid, selectedOptionId: uuid2, textAnswer: "x", clientSeq: 1 }).success).toBe(false);
  });
  it("proctorEventSchema menolak tipe server-only", () => {
    expect(proctorEventSchema.safeParse({ type: "TAB_HIDDEN" }).success).toBe(true);
    expect(proctorEventSchema.safeParse({ type: "FORCE_SUBMIT" }).success).toBe(false);
    expect(proctorEventSchema.safeParse({ type: "HEARTBEAT_LOST" }).success).toBe(false);
  });
});
