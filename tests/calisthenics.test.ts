import { describe, expect, it } from "vitest";
import { CALISTHENICS_EXERCISES } from "@/content/exercises-calisthenics";
import { PROGRESSION_TRACKS } from "@/content/progressions";
import { CALISTHENICS_BANDS, CALISTHENICS_BAND_LABELS } from "@/content/calisthenics-types";
import { UPPER_BODY_EXERCISES } from "@/content/exercises-upper";
import { LOWER_BODY_EXERCISES } from "@/content/exercises-lower";
import { HYBRID_SLOTS, HYBRID_SUBSTITUTIONS } from "@/lib/hybrid";
import { EXERCISE_CATEGORIES } from "@/lib/constants";

const ALL = [...UPPER_BODY_EXERCISES, ...LOWER_BODY_EXERCISES, ...CALISTHENICS_EXERCISES];
const BY_SLUG = new Map(ALL.map((exercise) => [exercise.slug, exercise]));

describe("calisthenics library", () => {
  it("uses all eight calisthenics categories", () => {
    const used = new Set(CALISTHENICS_EXERCISES.map((exercise) => exercise.band));
    expect(CALISTHENICS_BANDS.every((band) => used.has(band))).toBe(true);
    expect(Object.keys(CALISTHENICS_BAND_LABELS)).toHaveLength(8);
  });

  it("keeps every category valid for the shared filters", () => {
    const allowed = new Set<string>(EXERCISE_CATEGORIES);
    expect(CALISTHENICS_EXERCISES.every((exercise) => allowed.has(exercise.category))).toBe(true);
  });

  it("adds no duplicate slugs to the library", () => {
    const slugs = ALL.map((exercise) => exercise.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("keeps the full instructional payload and an equipment note", () => {
    for (const exercise of CALISTHENICS_EXERCISES) {
      expect(exercise.steps.length).toBeGreaterThanOrEqual(3);
      expect(exercise.mistakes.length).toBeGreaterThanOrEqual(2);
      expect(exercise.equipment.length).toBeGreaterThan(0);
      expect(exercise.equipmentNote.length).toBeGreaterThan(20);
      expect(exercise.primary.length).toBeGreaterThan(0);
      expect(exercise.reps).toMatch(/\d/);
      expect(exercise.rest).toMatch(/\d/);
      expect(["beginner", "moderate", "advanced"]).toContain(exercise.difficulty);
    }
  });

  it("treats arm-supported body weight as upper-body loading", () => {
    for (const exercise of CALISTHENICS_EXERCISES) {
      if (exercise.band === "push" || exercise.band === "pull") {
        expect(exercise.loadsLeftArm, exercise.slug).toBe(true);
        expect(exercise.upperBody, exercise.slug).toBe(true);
      }
    }
    // Planks and mountain climbers are core work but load the wrists.
    expect(CALISTHENICS_EXERCISES.find((e) => e.slug === "mountain-climbers")?.upperBody).toBe(true);
    // A hip mobility drill does not load the arm.
    expect(CALISTHENICS_EXERCISES.find((e) => e.slug === "hip-mobility")?.loadsLeftArm).toBe(false);
  });

  it("never claims a pull-up bar is available", () => {
    for (const exercise of CALISTHENICS_EXERCISES) {
      if (["pull-up", "chin-up", "negative-pull-up", "assisted-pull-up"].includes(exercise.slug)) {
        const copy = `${exercise.safety} ${exercise.equipmentNote}`.toLowerCase();
        expect(copy).toMatch(/bar/);
        expect(copy).toMatch(/band|table/);
      }
    }
  });
});

describe("progression ladders", () => {
  it("resolves every rung to a real exercise", () => {
    const dangling = PROGRESSION_TRACKS.flatMap((track) =>
      track.rungs.filter((rung) => !BY_SLUG.has(rung.slug)).map((rung) => `${track.key}:${rung.slug}`),
    );
    expect(dangling).toEqual([]);
  });

  it("has at least three ordered, unique rungs per track", () => {
    for (const track of PROGRESSION_TRACKS) {
      expect(track.rungs.length).toBeGreaterThanOrEqual(3);
      const slugs = track.rungs.map((rung) => rung.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
      expect(track.rungs.every((rung) => rung.criteria.length > 20)).toBe(true);
    }
  });

  it("matches the rung number recorded on the exercise", () => {
    for (const track of PROGRESSION_TRACKS) {
      track.rungs.forEach((rung, index) => {
        const exercise = CALISTHENICS_EXERCISES.find((item) => item.slug === rung.slug);
        if (!exercise || exercise.track !== track.key) return;
        expect(exercise.level, rung.slug).toBe(index + 1);
      });
    }
  });
});

describe("hybrid substitutions", () => {
  it("only names movements that exist in the library", () => {
    const dangling = [
      ...HYBRID_SLOTS.flatMap((slot) => slot.options.filter((slug) => !BY_SLUG.has(slug))),
      ...Object.values(HYBRID_SUBSTITUTIONS).flat().filter((slug) => !BY_SLUG.has(slug)),
    ];
    expect(dangling).toEqual([]);
  });

  it("offers a bodyweight or band alternative for every main lift family", () => {
    for (const from of ["dumbbell-floor-press", "dumbbell-bent-over-row", "dumbbell-goblet-squat"]) {
      expect(HYBRID_SUBSTITUTIONS[from]?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it("states the volume rule for every hybrid slot", () => {
    for (const slot of HYBRID_SLOTS) {
      expect(slot.volumeNote.length).toBeGreaterThan(20);
      expect(slot.options.length).toBeGreaterThan(0);
    }
  });
});
