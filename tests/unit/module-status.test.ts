import { describe, expect, it } from "vitest";

import {
  computeModuleStatus,
  isLateWindowOpen,
  isMaterialVisible,
  type ModuleTiming,
} from "@/lib/module-status";

const openAt = new Date("2026-11-01T01:00:00Z");
const deadlineAt = new Date("2026-11-08T16:59:00Z");
const lateUntil = new Date("2026-11-10T16:59:00Z");
const lock: ModuleTiming = { openAt, deadlineAt, latePolicy: "LOCK", lateUntil: null };
const late: ModuleTiming = { openAt, deadlineAt, latePolicy: "ALLOW_LATE", lateUntil };

const at = (iso: string) => new Date(iso);

describe("computeModuleStatus", () => {
  it("Belum dibuka sebelum open_at", () => {
    expect(computeModuleStatus(lock, at("2026-11-01T00:59:59Z"))).toBe("BELUM_DIBUKA");
  });
  it("Dibuka tepat pada open_at (inklusif)", () => {
    expect(computeModuleStatus(lock, openAt)).toBe("DIBUKA");
  });
  it("Dibuka sebelum deadline", () => {
    expect(computeModuleStatus(lock, at("2026-11-08T16:58:59Z"))).toBe("DIBUKA");
  });
  it("Lewat deadline tepat pada deadline (eksklusif)", () => {
    expect(computeModuleStatus(lock, deadlineAt)).toBe("LEWAT_DEADLINE");
  });
  it("ALLOW_LATE tetap berstatus Lewat deadline setelah deadline", () => {
    expect(computeModuleStatus(late, at("2026-11-09T00:00:00Z"))).toBe("LEWAT_DEADLINE");
  });
});

describe("isLateWindowOpen", () => {
  it("false untuk LOCK", () => {
    expect(isLateWindowOpen(lock, at("2026-11-09T00:00:00Z"))).toBe(false);
  });
  it("true di antara deadline dan late_until", () => {
    expect(isLateWindowOpen(late, at("2026-11-09T00:00:00Z"))).toBe(true);
  });
  it("false sebelum deadline dan setelah late_until", () => {
    expect(isLateWindowOpen(late, at("2026-11-05T00:00:00Z"))).toBe(false);
    expect(isLateWindowOpen(late, lateUntil)).toBe(false);
  });
});

describe("isMaterialVisible", () => {
  it("materi terlihat sejak open_at", () => {
    expect(isMaterialVisible(lock, at("2026-11-01T00:00:00Z"))).toBe(false);
    expect(isMaterialVisible(lock, openAt)).toBe(true);
  });
});
