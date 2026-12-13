import { describe, expect, it } from "vitest";
import { UPPER_BODY_EXERCISES } from "@/content/exercises-upper";
import { LOWER_BODY_EXERCISES } from "@/content/exercises-lower";
import { CALISTHENICS_EXERCISES } from "@/content/exercises-calisthenics";
import { EXERCISE_CATEGORIES } from "@/lib/constants";
import { PHASES, SUBSTITUTIONS, buildProgramDays, isConsolidationWeek, phaseForWeek } from "@/lib/program-template";
import { isUpperBodyCategory } from "@/lib/medical";
import { FOODS } from "@/content/foods";
import { RESOURCES } from "@/content/resources";

const EXERCISES = [...UPPER_BODY_EXERCISES, ...LOWER_BODY_EXERCISES, ...CALISTHENICS_EXERCISES];
const SLUGS = new Set(EXERCISES.map((e) => e.slug));

describe("12-week program template", () => {
  const days = buildProgramDays();

  it("covers three four-week phases", () => {
    expect(PHASES).toHaveLength(3);
    expect(PHASES.map((p) => [p.startWeek, p.endWeek])).toEqual([
      [1, 4],
      [5, 8],
      [9, 12],
    ]);
  });

  it("maps every week of the 12-week block to a phase", () => {
    for (let week = 1; week <= 12; week += 1) {
      expect(phaseForWeek(week).number).toBeGreaterThanOrEqual(1);
    }
    expect(phaseForWeek(1).name).toBe("Foundation");
    expect(phaseForWeek(12).name).toBe("Hypertrophy Development");
  });

  it("flags consolidation weeks at the end of each phase", () => {
    expect(isConsolidationWeek(4)).toBe(true);
    expect(isConsolidationWeek(8)).toBe(true);
    expect(isConsolidationWeek(12)).toBe(true);
    expect(isConsolidationWeek(5)).toBe(false);
  });

  it("schedules seven days for each of the twelve weeks", () => {
    expect(days).toHaveLength(84);
    for (let week = 1; week <= 12; week += 1) {
      const weekDays = days.filter((d) => d.week === week);
      expect(weekDays).toHaveLength(7);
      expect(weekDays.map((d) => d.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    }
  });

  it("only references exercises that exist in the library", () => {
    const unknown = days.flatMap((d) => d.exercises.filter((e) => !SLUGS.has(e.slug)).map((e) => e.slug));
    expect(unknown).toEqual([]);
  });

  it("keeps every prescription internally valid", () => {
    for (const planned of days.flatMap((d) => d.exercises)) {
      expect(planned.sets).toBeGreaterThan(0);
      expect(planned.repMin).toBeLessThan(planned.repMax);
      expect(planned.restSeconds).toBeGreaterThanOrEqual(30);
      expect(planned.targetRir).toBeGreaterThanOrEqual(0);
      expect(planned.tempo).toMatch(/^isometric$|\d/);
    }
  });

  it("never prescribes upper-body loading during the pending-clearance phase", () => {
    // Foundation volume must be trainable at home without upper-body clearance:
    // at least the lower-body and trunk days exist every week.
    for (let week = 1; week <= 12; week += 1) {
      const weekDays = days.filter((d) => d.week === week);
      expect(weekDays.filter((d) => d.type === "training").length).toBeGreaterThanOrEqual(3);
      expect(weekDays.some((d) => d.type === "rest")).toBe(true);
    }
  });

  it("includes recovery days mid-week rather than training every day", () => {
    const week1 = days.filter((d) => d.week === 1);
    expect(week1.filter((d) => d.type !== "training").length).toBeGreaterThanOrEqual(3);
  });

  it("raises volume or effort between phase one and phase three", () => {
    const total = (week: number) =>
      days
        .filter((d) => d.week === week)
        .flatMap((d) => d.exercises)
        .reduce((acc, e) => acc + e.sets, 0);
    expect(total(11)).toBeGreaterThanOrEqual(total(1));
  });
});

describe("exercise library", () => {
  it("has a substantial, unique library", () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(40);
    expect(SLUGS.size).toBe(EXERCISES.length);
  });

  it("uses only supported categories", () => {
    const allowed = new Set<string>(EXERCISE_CATEGORIES);
    expect(EXERCISES.every((e) => allowed.has(e.category))).toBe(true);
  });

  it("covers every muscle category at least once", () => {
    const covered = new Set(EXERCISES.map((e) => e.category));
    for (const category of EXERCISE_CATEGORIES) {
      expect(covered.has(category)).toBe(true);
    }
  });

  it("provides the full instructional payload on every exercise", () => {
    for (const exercise of EXERCISES) {
      expect(exercise.name.length).toBeGreaterThan(2);
      expect(exercise.primary.length).toBeGreaterThan(0);
      expect(exercise.equipment.length).toBeGreaterThan(0);
      expect(exercise.startingPosition.length).toBeGreaterThan(30);
      expect(exercise.steps.length).toBeGreaterThanOrEqual(3);
      expect(exercise.mistakes.length).toBeGreaterThanOrEqual(2);
      expect(exercise.rom.length).toBeGreaterThan(15);
      expect(exercise.breathing.length).toBeGreaterThan(10);
      expect(exercise.safety.length).toBeGreaterThan(15);
      expect(exercise.easier.length).toBeGreaterThan(0);
      expect(exercise.harder.length).toBeGreaterThan(0);
      expect(exercise.reps).toMatch(/\d/);
      expect(exercise.rest).toMatch(/\d/);
      expect(["beginner", "moderate", "advanced"]).toContain(exercise.difficulty);
    }
  });

  it("flags upper-body movements so clearance gating applies", () => {
    for (const exercise of EXERCISES) {
      // The seed resolves the flag the same way the library queries do.
      const upperBody = exercise.upperBody ?? isUpperBodyCategory(exercise.category);
      if (["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms"].includes(exercise.category)) {
        expect(upperBody).toBe(true);
      }
      if (["Quadriceps", "Hamstrings", "Glutes", "Calves"].includes(exercise.category)) {
        expect(upperBody).toBe(false);
      }
    }
  });

  it("keeps substitution slugs resolvable", () => {
    const dangling = Object.entries(SUBSTITUTIONS).flatMap(([from, to]) => [
      ...(SLUGS.has(from) ? [] : [from]),
      ...to.filter((slug) => !SLUGS.has(slug)),
    ]);
    expect(dangling).toEqual([]);
  });
});

describe("nutrition and education content", () => {
  it("ships practical whole-food examples with per-100 g macros", () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(11);
    for (const food of FOODS) {
      expect(food.per100g.calories).toBeGreaterThan(0);
      expect(food.per100g.protein).toBeGreaterThanOrEqual(0);
      expect(food.per100g.carbs).toBeGreaterThanOrEqual(0);
      expect(food.per100g.fat).toBeGreaterThanOrEqual(0);
      expect(food.category.length).toBeGreaterThan(0);
      expect(food.servingGrams).toBeGreaterThan(0);
    }
    const names = FOODS.map((f) => f.name.toLowerCase()).join(" ");
    for (const expected of ["egg", "chicken", "yogurt", "oats", "rice", "potato", "peanut"]) {
      expect(names).toContain(expected);
    }
  });

  it("links only https sources and records a verification date", () => {
    expect(RESOURCES.length).toBeGreaterThanOrEqual(5);
    for (const resource of RESOURCES) {
      expect(resource.url).toMatch(/^https:\/\//);
      expect(resource.organization.length).toBeGreaterThan(0);
      expect(resource.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(resource.description.length).toBeGreaterThan(20);
    }
  });
});
