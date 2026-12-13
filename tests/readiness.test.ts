import { describe, expect, it } from "vitest";
import { computeReadiness, type RecoveryDay } from "@/lib/readiness";

const day = (overrides: Partial<RecoveryDay> = {}): RecoveryDay => ({
  date: "2026-12-10",
  sleepHours: 8,
  sleepQuality: 4,
  soreness: 2,
  energy: 4,
  restDay: false,
  ...overrides,
});

const base = { completedSessionsThisWeek: 1, plannedSessionsThisWeek: 4, medicalBlocked: false };

describe("training readiness", () => {
  it("refuses to invent a score with fewer than two logged days", () => {
    const result = computeReadiness({ ...base, recovery: [day()] });
    expect(result.score).toBeNull();
    expect(result.band).toBe("unknown");
    expect(result.summary).toMatch(/will not guess/i);
  });

  it("scores well-rested, low-soreness days as ready or primed", () => {
    const result = computeReadiness({
      ...base,
      recovery: [day(), day({ date: "2026-12-09" })],
    });
    expect(result.score).not.toBeNull();
    expect(["primed", "ready"]).toContain(result.band);
    expect(result.factors.length).toBeGreaterThan(0);
  });

  it("drops into under-recovered territory on poor sleep and high soreness", () => {
    const result = computeReadiness({
      ...base,
      recovery: [
        day({ sleepHours: 5, sleepQuality: 1, soreness: 5, energy: 1 }),
        day({ sleepHours: 5, sleepQuality: 1, soreness: 5, energy: 1 }),
      ],
    });
    expect(result.band).toBe("under_recovered");
    expect(result.score!).toBeLessThan(50);
    expect(result.summary).toMatch(/walk|sleep/i);
  });

  it("clamps the score and flags a completed training week", () => {
    const result = computeReadiness({
      ...base,
      completedSessionsThisWeek: 4,
      recovery: [day({ sleepHours: 10 }), day({ sleepHours: 10 })],
    });
    expect(result.score!).toBeLessThanOrEqual(98);
    expect(result.factors.some((f) => f.label === "Weekly training load")).toBe(true);
  });

  it("never returns a score outside 10–98", () => {
    const result = computeReadiness({
      ...base,
      recovery: [
        day({ sleepHours: 1, sleepQuality: 0, soreness: 99, energy: 0 }),
        day({ sleepHours: 1, sleepQuality: 0, soreness: 99, energy: 0 }),
      ],
    });
    expect(result.score).toBeGreaterThanOrEqual(10);
    expect(result.score).toBeLessThanOrEqual(98);
  });

  it("mentions the medical gate when upper-body loading is blocked", () => {
    const result = computeReadiness({ ...base, medicalBlocked: true, recovery: [day(), day()] });
    expect(result.summary).toMatch(/medically gated/i);
  });

  it("counts only genuinely logged days", () => {
    const blank = day({ sleepHours: null, sleepQuality: null, soreness: null, energy: null });
    const result = computeReadiness({ ...base, recovery: [day(), blank, blank] });
    expect(result.daysOfData).toBe(1);
    expect(result.score).toBeNull();
  });
});
