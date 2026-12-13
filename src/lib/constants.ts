export const EXERCISE_CATEGORIES = [
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Forearms",
  "Quadriceps",
  "Hamstrings",
  "Glutes",
  "Calves",
  "Abdominals",
  "Core",
  "Mobility",
] as const;

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export const MUSCLE_GROUPS = EXERCISE_CATEGORIES;

export const EQUIPMENT_CATEGORIES = [
  "dumbbells",
  "resistance_band",
  "bench",
  "barbell",
  "kettlebell",
  "machine",
  "bodyweight",
  "pull_up_bar",
  "other",
] as const;

export const EQUIPMENT_LABELS: Record<string, string> = {
  dumbbells: "Dumbbells",
  resistance_band: "Resistance bands",
  bench: "Bench / chair / step",
  barbell: "Barbell & plates",
  kettlebell: "Kettlebell",
  machine: "Machine / cable",
  bodyweight: "Bodyweight",
  pull_up_bar: "Pull-up bar",
  other: "Other",
};

export const EQUIPMENT_TAGS: Record<string, string> = {
  dumbbells: "Dumbbells",
  "resistance-band": "Bands",
  bodyweight: "Bodyweight",
  bench: "Bench",
  chair: "Chair",
  wall: "Wall",
  stairs: "Stairs / step",
  "pull-up-bar": "Pull-up bar",
  towel: "Towel",
  mat: "Mat",
};

export const DIFFICULTIES = ["beginner", "moderate", "advanced"] as const;

export const SIDES = [
  { value: "left", label: "Left side" },
  { value: "right", label: "Right side" },
  { value: "bilateral", label: "Both sides" },
] as const;

export const RESTRICTION_REGIONS = [
  { value: "upper_limb", label: "Upper limb (shoulder / elbow / wrist)" },
  { value: "left_shoulder", label: "Left shoulder" },
  { value: "left_elbow", label: "Left elbow" },
  { value: "left_wrist", label: "Left wrist" },
  { value: "trunk", label: "Trunk / spine" },
  { value: "lower_limb", label: "Lower limb" },
] as const;

export const RESTRICTION_TYPES = [
  { value: "pending_clearance", label: "Pending clearance — block loading" },
  { value: "load_limit", label: "Load limit" },
  { value: "rom_limit", label: "Range-of-motion limit" },
  { value: "exercise_ban", label: "Exercise prohibited" },
  { value: "neuro_vascular", label: "Nerve / vascular caution" },
] as const;

export const GOALS = [
  { value: "build_muscle_balanced", label: "Build muscle, balanced physique" },
  { value: "recomposition", label: "Recomposition" },
  { value: "fat_loss_muscle_retention", label: "Fat loss, keep muscle" },
  { value: "strength", label: "Strength emphasis" },
] as const;

export const EXPERIENCE_LEVELS = [
  { value: "beginner", label: "Beginner" },
  { value: "returning", label: "Returning after a break" },
  { value: "experienced_recreational", label: "Experienced recreational" },
  { value: "advanced", label: "Advanced" },
] as const;
