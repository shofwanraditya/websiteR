import { describe, expect, it } from "vitest";

import { toCsv } from "@/lib/csv";
import { canReadFile } from "@/lib/ta/access";
import { planReset, planSubmission, type ExistingSubmission } from "@/lib/ta/submission-plan";
import { evaluateSubmissionWindow } from "@/lib/ta/window";
import { scoreSchema } from "@/lib/validation/grade";

const timing = (over: Partial<Parameters<typeof evaluateSubmissionWindow>[0]> = {}) => ({
  openAt: new Date("2026-12-01T00:00:00Z"),
  deadlineAt: new Date("2026-12-08T00:00:00Z"),
  latePolicy: "LOCK" as const,
  lateUntil: null,
  ...over,
});

describe("evaluateSubmissionWindow", () => {
  it("menolak sebelum waktu buka", () => {
    const r = evaluateSubmissionWindow(timing(), new Date("2026-11-30T23:59:00Z"));
    expect(r).toEqual({ ok: false, reason: "NOT_OPEN" });
  });

  it("menerima tepat waktu di antara open dan deadline", () => {
    const r = evaluateSubmissionWindow(timing(), new Date("2026-12-04T00:00:00Z"));
    expect(r).toEqual({ ok: true, isLate: false });
  });

  it("LOCK: menolak setelah deadline", () => {
    const r = evaluateSubmissionWindow(timing(), new Date("2026-12-08T00:00:01Z"));
    expect(r).toEqual({ ok: false, reason: "CLOSED" });
  });

  it("ALLOW_LATE: terlambat sebelum late_until, ditolak setelahnya", () => {
    const m = timing({ latePolicy: "ALLOW_LATE", lateUntil: new Date("2026-12-10T00:00:00Z") });
    expect(evaluateSubmissionWindow(m, new Date("2026-12-09T00:00:00Z"))).toEqual({ ok: true, isLate: true });
    expect(evaluateSubmissionWindow(m, new Date("2026-12-10T00:00:01Z"))).toEqual({ ok: false, reason: "CLOSED" });
  });
});

describe("scoreSchema", () => {
  it("menerima 0 dan 100", () => {
    expect(scoreSchema.parse("0")).toBe(0);
    expect(scoreSchema.parse("100")).toBe(100);
    expect(scoreSchema.parse("  85  ")).toBe(85);
  });
  it("menolak di luar rentang dan bukan bilangan bulat", () => {
    for (const bad of ["-1", "101", "85.5", "+5", "1e2", "", "abc"]) {
      expect(scoreSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe("planSubmission", () => {
  it("pengumpulan pertama → revisi 1, tanpa file lama", () => {
    expect(planSubmission(null, false)).toEqual({
      ok: true,
      mode: "create",
      revision: 1,
      isLate: false,
      staleFileId: null,
      staleStorageKey: null,
    });
  });

  it("penggantian → revisi+1 dan file lama ditandai untuk dihapus", () => {
    const existing: ExistingSubmission = {
      id: "s1",
      revision: 2,
      fileId: "f1",
      file: { id: "f1", storageKey: "k1" },
      grade: null,
    };
    expect(planSubmission(existing, true)).toEqual({
      ok: true,
      mode: "replace",
      revision: 3,
      isLate: true,
      staleFileId: "f1",
      staleStorageKey: "k1",
    });
  });

  it("setelah dinilai → tidak boleh diganti", () => {
    const existing: ExistingSubmission = {
      id: "s1",
      revision: 1,
      fileId: "f1",
      file: { id: "f1", storageKey: "k1" },
      grade: { score: 80 },
    };
    expect(planSubmission(existing, false)).toEqual({ ok: false, reason: "GRADED" });
  });
});

describe("planReset", () => {
  it("mencatat file & nilai yang akan dihapus", () => {
    const existing: ExistingSubmission = {
      id: "s9",
      revision: 3,
      fileId: "f9",
      file: { id: "f9", storageKey: "k9" },
      grade: { score: 90 },
    };
    expect(planReset(existing)).toEqual({ submissionId: "s9", hadGrade: true, fileId: "f9", storageKey: "k9" });
  });
  it("tanpa file dan tanpa nilai", () => {
    const existing: ExistingSubmission = { id: "s0", revision: 1, fileId: null, file: null, grade: null };
    expect(planReset(existing)).toEqual({ submissionId: "s0", hadGrade: false, fileId: null, storageKey: null });
  });
});

describe("canReadFile", () => {
  const asisten = { id: "a1", role: "ASISTEN" as const };
  const praktikan = { id: "u1", role: "PRAKTIKAN" as const };

  it("asisten boleh membaca file apa pun", () => {
    expect(canReadFile(asisten, { isVisibleMaterial: false, submissionOwnerId: "u2" })).toBe(true);
  });
  it("praktikan boleh membaca file TA miliknya", () => {
    expect(canReadFile(praktikan, { isVisibleMaterial: false, submissionOwnerId: "u1" })).toBe(true);
  });
  it("praktikan TIDAK boleh membaca pengumpulan praktikan lain", () => {
    expect(canReadFile(praktikan, { isVisibleMaterial: false, submissionOwnerId: "u2" })).toBe(false);
  });
  it("praktikan boleh membaca materi modul yang terlihat, tapi bukan file lain", () => {
    expect(canReadFile(praktikan, { isVisibleMaterial: true, submissionOwnerId: null })).toBe(true);
    expect(canReadFile(praktikan, { isVisibleMaterial: false, submissionOwnerId: null })).toBe(false);
  });
});

describe("toCsv", () => {
  it("menulis BOM, header, dan baris CRLF", () => {
    const out = toCsv(["A", "B"], [["x", "y"]]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out).toBe("﻿A,B\r\nx,y\r\n");
  });
  it("meng-quote koma, kutip, dan baris baru", () => {
    expect(toCsv(["h"], [["a,b"]])).toContain('"a,b"');
    expect(toCsv(["h"], [['a"b']])).toContain('"a""b"');
    expect(toCsv(["h"], [["a\nb"]])).toContain('"a\nb"');
  });
  it("menetralkan injeksi formula dan sel kosong", () => {
    expect(toCsv(["h"], [["=SUM(A1)"]])).toContain("'=SUM(A1)");
    expect(toCsv(["h"], [[null]])).toBe("﻿h\r\n\r\n");
  });
});
