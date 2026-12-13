import type { ExerciseSeed } from "./exercises-upper";

/**
 * Calisthenics content model.
 *
 * `band` is the training category shown in the calisthenics library. It is
 * separate from `category`, which stays muscle-based so the existing filters,
 * muscle maps and medical gate keep working unchanged.
 */
export const CALISTHENICS_BANDS = [
  "beginner",
  "push",
  "pull",
  "shoulders",
  "arms",
  "core",
  "legs",
  "mobility",
] as const;

export type CalisthenicsBand = (typeof CALISTHENICS_BANDS)[number];

export const CALISTHENICS_BAND_LABELS: Record<CalisthenicsBand, string> = {
  beginner: "Beginner progressions",
  push: "Upper-body pushing",
  pull: "Upper-body pulling",
  shoulders: "Shoulders",
  arms: "Arms",
  core: "Core and abdominals",
  legs: "Legs",
  mobility: "Mobility and flexibility",
};

export type CalisthenicsSeed = ExerciseSeed & {
  band: CalisthenicsBand;
  /** Progression ladder key, when the movement belongs to a ladder. */
  track?: string;
  /** 1-based rung on its ladder. */
  level?: number;
  /** Plain-language note about what the movement really needs. */
  equipmentNote: string;
  /**
   * True when the movement loads the left wrist, elbow, forearm or shoulder.
   * These stay behind the clinician gate even though no dumbbell is used.
   */
  loadsLeftArm: boolean;
  /** Movement family used by the hybrid substitution rules. */
  discipline?: "bodyweight" | "band" | "mobility";
};
