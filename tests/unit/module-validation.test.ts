import { describe, expect, it } from "vitest";
import { z } from "zod";

import { jakartaLocalToUtc, utcToJakartaLocalInput } from "@/lib/datetime";
import { isPdfMagic, sanitizeFileName } from "@/lib/validation/file";
import { moduleInputSchema } from "@/lib/validation/module";

const base = {
  orderNo: "2",
  slug: "Modul-2-Interrupt",
  title: "Interrupt & Timer",
  description: "",
  openAt: "2026-12-01T08:00",
  deadlineAt: "2026-12-08T23:59",
  latePolicy: "LOCK",
  lateUntil: "",
  taAllowFile: true,
  taAllowGithub: false,
  taMaxSizeMb: "20",
  isPublished: false,
  academicPeriod: "2026/2027-1",
};

function errorsOf(input: unknown) {
  const r = moduleInputSchema.safeParse(input);
  if (r.success) return {};
  return z.flattenError(r.error).fieldErrors as Record<string, string[] | undefined>;
}

describe("moduleInputSchema", () => {
  it("menerima input valid, normalisasi slug, konversi WIB ke UTC", () => {
    const r = moduleInputSchema.parse(base);
    expect(r.slug).toBe("modul-2-interrupt");
    expect(r.orderNo).toBe(2);
    expect(r.openAt.toISOString()).toBe("2026-12-01T01:00:00.000Z");
    expect(r.deadlineAt.toISOString()).toBe("2026-12-08T16:59:00.000Z");
    expect(r.lateUntil).toBeNull();
  });

  it("menolak deadline yang tidak setelah waktu buka", () => {
    expect(errorsOf({ ...base, deadlineAt: base.openAt }).deadlineAt).toBeDefined();
    expect(errorsOf({ ...base, deadlineAt: "2026-11-30T08:00" }).deadlineAt).toBeDefined();
  });

  it("ALLOW_LATE wajib late_until setelah deadline", () => {
    expect(errorsOf({ ...base, latePolicy: "ALLOW_LATE" }).lateUntil).toBeDefined();
    expect(
      errorsOf({ ...base, latePolicy: "ALLOW_LATE", lateUntil: "2026-12-08T23:59" }).lateUntil,
    ).toBeDefined();
    const ok = moduleInputSchema.parse({
      ...base,
      latePolicy: "ALLOW_LATE",
      lateUntil: "2026-12-10T23:59",
    });
    expect(ok.lateUntil?.toISOString()).toBe("2026-12-10T16:59:00.000Z");
  });

  it("late_until diabaikan (null) untuk LOCK", () => {
    const r = moduleInputSchema.parse({ ...base, lateUntil: "2026-12-10T23:59" });
    expect(r.lateUntil).toBeNull();
  });

  it("minimal satu metode TA", () => {
    expect(errorsOf({ ...base, taAllowFile: false, taAllowGithub: false }).taAllowFile).toBeDefined();
  });

  it("menolak slug, periode, tanggal, nomor urut, dan enum yang tidak valid", () => {
    expect(errorsOf({ ...base, slug: "modul 2!" }).slug).toBeDefined();
    expect(errorsOf({ ...base, academicPeriod: "2026-ganjil" }).academicPeriod).toBeDefined();
    expect(errorsOf({ ...base, openAt: "2026-02-31T08:00" }).openAt).toBeDefined();
    expect(errorsOf({ ...base, orderNo: "0" }).orderNo).toBeDefined();
    expect(errorsOf({ ...base, latePolicy: "WHATEVER" }).latePolicy).toBeDefined();
  });
});

describe("datetime WIB", () => {
  it("roundtrip input datetime-local", () => {
    const d = jakartaLocalToUtc("2026-11-28T07:30")!;
    expect(d.toISOString()).toBe("2026-11-28T00:30:00.000Z");
    expect(utcToJakartaLocalInput(d)).toBe("2026-11-28T07:30");
  });
  it("menolak format salah", () => {
    expect(jakartaLocalToUtc("28/11/2026 07:30")).toBeNull();
  });
});

describe("validasi file", () => {
  it("cek magic bytes PDF", () => {
    expect(isPdfMagic(new TextEncoder().encode("%PDF-1.7\n..."))).toBe(true);
    expect(isPdfMagic(new TextEncoder().encode("<html>%PDF-"))).toBe(false);
    expect(isPdfMagic(new Uint8Array([0x25, 0x50]))).toBe(false);
  });
  it("sanitasi nama file", () => {
    expect(sanitizeFileName("..\\..\\evil.pdf")).toBe("evil.pdf");
    expect(sanitizeFileName('a"b<c>.pdf')).toBe("a_b_c_.pdf");
    expect(sanitizeFileName("")).toBe("file");
  });
});
