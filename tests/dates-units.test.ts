import { describe, expect, it } from "vitest";
import {
  addDaysToKey,
  currentWeekNumber,
  dayKey,
  formatDayShort,
  isoWeekday,
  mondayOfWeek,
  parseDayKey,
  startOfDayUTC,
  weekdayName,
} from "@/lib/dates";
import {
  displayLength,
  displayWeight,
  formatWeight,
  kgToLb,
  lbToKg,
  lengthUnit,
  toCm,
  toKg,
  weightUnit,
} from "@/lib/units";

describe("date helpers", () => {
  it("produces stable day keys", () => {
    expect(dayKey(new Date("2026-12-13T09:30:00Z"))).toBe("2026-12-13");
    expect(parseDayKey("2026-12-13")?.toISOString()).toBe("2026-12-13T00:00:00.000Z");
    expect(parseDayKey("nonsense")).toBeNull();
  });

  it("adds days across month boundaries and leap years", () => {
    expect(addDaysToKey("2026-02-27", 2)).toBe("2026-03-01");
    expect(addDaysToKey("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysToKey("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("maps weekdays with Monday as 1 and Sunday as 7", () => {
    expect(isoWeekday(new Date("2026-12-14T00:00:00Z"))).toBe(1);
    expect(isoWeekday(new Date("2026-12-20T00:00:00Z"))).toBe(7);
    expect(weekdayName(1)).toBe("Monday");
    expect(weekdayName(7)).toBe("Sunday");
  });

  it("finds the Monday of a week", () => {
    expect(mondayOfWeek("2026-12-13")).toBe("2026-12-07");
    expect(mondayOfWeek("2026-12-07")).toBe("2026-12-07");
  });

  it("computes the program week from a start date", () => {
    // Local noon avoids timezone edges: a start date is stored at UTC midnight
    // of the local calendar day.
    const localNoon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0);
    const start = startOfDayUTC(localNoon(2026, 10, 5));
    expect(currentWeekNumber(start, localNoon(2026, 10, 5))).toBe(1);
    expect(currentWeekNumber(start, localNoon(2026, 10, 11))).toBe(1);
    expect(currentWeekNumber(start, localNoon(2026, 10, 12))).toBe(2);
    // The program is 12 weeks long, so later dates clamp to the final week.
    expect(currentWeekNumber(start, localNoon(2027, 1, 10))).toBe(12);
  });

  it("formats a short day label", () => {
    expect(formatDayShort("2026-12-13")).toMatch(/Dec/);
  });
});

describe("unit conversion", () => {
  it("converts kilograms and pounds both ways", () => {
    expect(Math.round(kgToLb(78))).toBe(172);
    expect(lbToKg(172)).toBeCloseTo(78.02, 1);
  });

  it("labels units by system", () => {
    expect(weightUnit("metric")).toBe("kg");
    expect(weightUnit("imperial")).toBe("lb");
    expect(lengthUnit("metric")).toBe("cm");
    expect(lengthUnit("imperial")).toBe("in");
  });

  it("displays weight without altering stored metric values", () => {
    expect(displayWeight(78, "metric")).toBe(78);
    expect(displayWeight(78, "imperial")).toBe(172);
    expect(displayWeight(null, "metric")).toBeNull();
    expect(formatWeight(5.4, "metric")).toBe("5.4 kg");
    expect(formatWeight(null, "metric")).toBe("—");
  });

  it("converts body measurements", () => {
    expect(displayLength(178, "metric")).toBe(178);
    expect(displayLength(178, "imperial")).toBe(70.1);
    expect(toCm(70, "imperial")).toBe(177.8);
    expect(toCm("", "metric")).toBeNull();
    expect(toCm("abc", "metric")).toBeNull();
  });

  it("round-trips a weight entry typed in pounds", () => {
    const kg = toKg(120, "imperial");
    expect(kg).toBeCloseTo(54.43, 2);
    expect(displayWeight(kg, "imperial")).toBe(120);
  });

  it("passes metric input through unchanged", () => {
    expect(toKg(5.4, "metric")).toBe(5.4);
    expect(toKg(null, "metric")).toBeNull();
  });
});
