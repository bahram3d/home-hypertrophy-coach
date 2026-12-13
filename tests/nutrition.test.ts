import { describe, expect, it } from "vitest";
import {
  defaultMacros,
  deficitPercent,
  estimateMaintenance,
  macroCalories,
  mifflinStJeor,
  progressPercent,
  proteinTargetRange,
  scaleFood,
  sumEntries,
  waterTargetMl,
} from "@/lib/nutrition";

const profile = {
  sex: "male",
  age: 47,
  heightCm: 178,
  weightKg: 78,
  dailySteps: 3000,
  weeklySessions: 4,
};

describe("nutrition maths", () => {
  it("computes Mifflin-St Jeor BMR for the seeded profile", () => {
    // 10×78 + 6.25×178 − 5×47 + 5 = 1662.5, rounded.
    expect(mifflinStJeor(profile)).toBe(1663);
  });

  it("uses the female constant when sex is female", () => {
    expect(mifflinStJeor({ ...profile, sex: "female" })).toBe(1497);
  });

  it("estimates maintenance above BMR without inflating activity", () => {
    const { maintenance, bmr } = estimateMaintenance(profile);
    expect(maintenance).toBeGreaterThan(bmr);
    expect(maintenance).toBeLessThan(bmr * 1.7);
  });

  it("raises maintenance with more steps and sessions", () => {
    const low = estimateMaintenance(profile).maintenance;
    const high = estimateMaintenance({ ...profile, dailySteps: 12000, weeklySessions: 6 }).maintenance;
    expect(high).toBeGreaterThan(low);
  });

  it("keeps the default protein target inside 130–155 g for 78 kg", () => {
    const range = proteinTargetRange(78);
    expect(range.min).toBe(125);
    expect(range.max).toBe(156);
    expect(range.min).toBeLessThanOrEqual(130);
    expect(range.max).toBeGreaterThanOrEqual(155);
  });

  it("splits remaining calories into carbs after protein and fat", () => {
    const macros = defaultMacros(78, 2400, 130, 155);
    expect(macros.protein).toBe(143);
    expect(macros.fat).toBe(70);
    expect(macros.carbs).toBeGreaterThan(150);
    expect(macroCalories(macros.protein, macros.carbs, macros.fat)).toBeGreaterThan(2300);
  });

  it("never produces negative carbs", () => {
    const macros = defaultMacros(78, 800, 130, 155);
    expect(macros.carbs).toBeGreaterThanOrEqual(0);
  });

  it("does not default to an aggressive deficit", () => {
    const maintenance = estimateMaintenance(profile).maintenance;
    const gentle = Math.round(maintenance * 0.92);
    expect(deficitPercent(gentle, maintenance)).toBeLessThanOrEqual(10);
    expect(deficitPercent(maintenance, maintenance)).toBe(0);
    expect(deficitPercent(100, 0)).toBe(0);
  });

  it("sums entries and tolerates missing water", () => {
    const totals = sumEntries([
      { calories: 400, proteinG: 30, carbsG: 40, fatG: 10, waterMl: 500 },
      { calories: 300, proteinG: 25, carbsG: 20, fatG: 12, waterMl: null },
    ]);
    expect(totals.calories).toBe(700);
    expect(totals.protein).toBe(55);
    expect(totals.waterMl).toBe(500);
  });

  it("scales per-100 g food values", () => {
    const scaled = scaleFood({ calories: 155, protein: 13, carbs: 1.1, fat: 11 }, 150);
    expect(scaled.calories).toBe(232.5);
    expect(scaled.proteinG).toBe(19.5);
  });

  it("scales protein to zero for zero grams", () => {
    expect(scaleFood({ calories: 100, protein: 10, carbs: 0, fat: 0 }, 0).proteinG).toBe(0);
  });

  it("targets water from body weight", () => {
    expect(waterTargetMl(78)).toBe(2730);
  });

  it("caps progress percentages and guards a zero target", () => {
    expect(progressPercent(50, 100)).toBe(50);
    expect(progressPercent(500, 100)).toBe(150);
    expect(progressPercent(50, 0)).toBe(0);
  });
});
