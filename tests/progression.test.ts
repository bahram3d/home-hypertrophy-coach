import { describe, expect, it } from "vitest";
import { setVolumeKg, suggestProgression, type LoggedSet } from "@/lib/progression";

const prescription = { sets: 2, repMin: 8, repMax: 12, targetRir: 2, equipmentLimited: true };

const set = (overrides: Partial<LoggedSet> = {}): LoggedSet => ({
  weightKg: 5.4,
  reps: 12,
  rir: 2,
  completed: true,
  ...overrides,
});

describe("progressive overload engine", () => {
  it("withholds progression entirely while a medical block is active", () => {
    const result = suggestProgression({
      lastSets: [set(), set()],
      prescription,
      medicalBlocked: true,
    });
    expect(result.action).toBe("blocked");
    expect(result.medicalHold).toBe(true);
    expect(result.suggestedWeightKg).toBeNull();
  });

  it("asks for a baseline before suggesting anything", () => {
    const result = suggestProgression({ lastSets: [], prescription, medicalBlocked: false });
    expect(result.action).toBe("hold");
    expect(result.headline).toMatch(/baseline/i);
  });

  it("will not progress on partial volume", () => {
    const result = suggestProgression({ lastSets: [set()], prescription, medicalBlocked: false });
    expect(result.action).toBe("hold");
    expect(result.headline).toMatch(/complete all/i);
  });

  it("holds when the prescription was missed", () => {
    const sets = [set({ reps: 7, rir: 1 }), set({ reps: 6, rir: 0 })];
    const result = suggestProgression({ lastSets: sets, prescription, medicalBlocked: false });
    expect(result.action).toBe("hold");
    expect(result.suggestedWeightKg).toBe(5.4);
  });

  it("adds reps with fixed dumbbells once the top of the range is reached cleanly", () => {
    const sets = [set({ reps: 12, rir: 2 }), set({ reps: 12, rir: 2 })];
    const result = suggestProgression({ lastSets: sets, prescription, medicalBlocked: false });
    expect(result.action).toBe("add_reps");
    expect(result.suggestedWeightKg).toBe(5.4);
    expect(result.suggestedRepTarget).toBeGreaterThan(12);
  });

  it("adds load when the weight is adjustable", () => {
    const sets = [set({ weightKg: 20, reps: 12, rir: 3 }), set({ weightKg: 20, reps: 12, rir: 3 })];
    const result = suggestProgression({
      lastSets: sets,
      prescription: { ...prescription, equipmentLimited: false },
      medicalBlocked: false,
    });
    expect(result.action).toBe("add_load");
    expect(result.suggestedWeightKg).toBeGreaterThan(20);
    expect(result.suggestedRepTarget).toBe(8);
  });

  it("flags an over-light load when reps blow past the ceiling", () => {
    const sets = [set({ reps: 20, rir: 4 }), set({ reps: 18, rir: 3 })];
    const result = suggestProgression({ lastSets: sets, prescription, medicalBlocked: false });
    expect(result.action).toBe("add_load");
    expect(result.headline).toMatch(/too light/i);
  });

  it("holds the load when pain is reported", () => {
    const sets = [set({ reps: 12 }), set({ reps: 12, painScore: 4 })];
    const result = suggestProgression({ lastSets: sets, prescription, medicalBlocked: false });
    expect(result.action).toBe("hold");
    expect(result.headline).toMatch(/pain/i);
  });

  it("backs off after a set taken to failure at the bottom of the range", () => {
    const sets = [set({ reps: 8, rir: 0 }), set({ reps: 8, rir: 0 })];
    const result = suggestProgression({ lastSets: sets, prescription, medicalBlocked: false });
    expect(result.action).toBe("reduce");
    expect(result.suggestedWeightKg).toBeLessThan(5.4);
  });

  it("respects a restricted load ceiling instead of adding weight", () => {
    const sets = [set({ weightKg: 5, reps: 12, rir: 3 }), set({ weightKg: 5, reps: 12, rir: 3 })];
    const result = suggestProgression({
      lastSets: sets,
      prescription: { ...prescription, equipmentLimited: false },
      medicalBlocked: false,
      restrictedMaxLoadKg: 5,
    });
    expect(result.action).toBe("add_reps");
    expect(result.medicalHold).toBe(true);
    expect(result.suggestedWeightKg).toBe(5);
  });

  it("progresses isometric holds by time", () => {
    const sets = [set({ weightKg: 0, reps: 45, rir: 1 }), set({ weightKg: 0, reps: 44, rir: 1 })];
    const result = suggestProgression({
      lastSets: sets,
      prescription: { sets: 2, repMin: 20, repMax: 45, targetRir: 1, isIsometric: true },
      medicalBlocked: false,
    });
    expect(result.action).toBe("add_reps");
    expect(result.suggestedRepTarget).toBeGreaterThan(45);
  });

  it("ignores warm-up sets for volume decisions", () => {
    const sets = [set({ reps: 20, isWarmup: true }), set({ reps: 8, rir: 2 }), set({ reps: 8, rir: 2 })];
    const result = suggestProgression({
      lastSets: sets,
      prescription: { ...prescription, repMax: 10, equipmentLimited: false },
      medicalBlocked: false,
    });
    expect(result.action).toBe("add_reps");
    expect(result.suggestedRepTarget).toBe(9);
  });

  it("computes display volume without inventing data", () => {
    expect(setVolumeKg(10, 10)).toBe(100);
    expect(setVolumeKg(null, 10)).toBe(0);
    expect(setVolumeKg(10, null)).toBe(0);
  });
});
