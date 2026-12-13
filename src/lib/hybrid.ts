/**
 * Hybrid training rules.
 *
 * Bodyweight work replaces dumbbell work, it does not stack on top of it. Each
 * substitution below swaps one prescribed lift for one permitted bodyweight or
 * band movement, so weekly volume stays roughly the same instead of doubling.
 * The medical gate filters every option at render time.
 */

export type HybridSlot = {
  key: string;
  title: string;
  pattern: string;
  /** What the slot replaces in the dumbbell program. */
  replaces: string;
  /** Why this keeps weekly volume sane. */
  volumeNote: string;
  options: string[];
};

export const HYBRID_SLOTS: HybridSlot[] = [
  {
    key: "horizontal-push",
    title: "Horizontal push",
    pattern: "push",
    replaces: "One dumbbell press slot",
    volumeNote:
      "Keep one pressing slot per week as bodyweight. Do not add it as a second press on the same day.",
    options: ["incline-push-up", "wall-push-up", "knee-push-up", "push-up"],
  },
  {
    key: "vertical-push",
    title: "Vertical push",
    pattern: "shoulder",
    replaces: "One overhead press slot",
    volumeNote: "Bodyweight pressing overhead is hard on the shoulder. Use it only when cleared and count it as the press.",
    options: ["pike-push-up", "wall-push-up"],
  },
  {
    key: "horizontal-pull",
    title: "Horizontal pull",
    pattern: "pull",
    replaces: "One dumbbell row slot",
    volumeNote: "A row is a row. Swap it, do not add it, or the upper back gets twice the weekly sets.",
    options: ["band-seated-row", "inverted-row"],
  },
  {
    key: "vertical-pull",
    title: "Vertical pull",
    pattern: "pull",
    replaces: "One band pulldown slot",
    volumeNote: "Use the table row when no bar exists. A pull-up bar is not assumed.",
    options: ["inverted-row", "band-lat-pulldown", "assisted-pull-up"],
  },
  {
    key: "squat",
    title: "Squat",
    pattern: "squat",
    replaces: "One goblet squat slot",
    volumeNote: "Bodyweight squats replace the loaded squat. Add tempo or a pause before adding reps.",
    options: ["bodyweight-squat", "tempo-squat", "split-squat"],
  },
  {
    key: "hinge",
    title: "Hinge",
    pattern: "hinge",
    replaces: "One Romanian deadlift slot",
    volumeNote: "The glute bridge and single-leg bridge cover hip extension without grip load.",
    options: ["glute-bridge", "single-leg-glute-bridge"],
  },
  {
    key: "trunk",
    title: "Trunk",
    pattern: "core",
    replaces: "One abdominal slot",
    volumeNote: "One trunk block per session is enough. Do not add planks to a day that already has core work.",
    options: ["dead-bug", "reverse-crunch", "bird-dog", "front-plank", "side-plank"],
  },
  {
    key: "mobility",
    title: "Mobility",
    pattern: "mobility",
    replaces: "Part of the warm-up, not a training slot",
    volumeNote: "Mobility is unloaded and never counts as a working set.",
    options: ["shoulder-mobility", "thoracic-rotation", "hip-mobility", "ankle-mobility", "hip-flexor-stretch"],
  },
];

/** Direct dumbbell to bodyweight swaps used on an exercise page. */
export const HYBRID_SUBSTITUTIONS: Record<string, string[]> = {
  "dumbbell-floor-press": ["incline-push-up", "wall-push-up", "push-up"],
  "dumbbell-floor-fly": ["incline-push-up"],
  "band-chest-press": ["incline-push-up", "wall-push-up"],
  "dumbbell-overhead-press": ["pike-push-up", "wall-push-up"],
  "band-overhead-press": ["wall-push-up"],
  "dumbbell-bent-over-row": ["inverted-row", "band-seated-row"],
  "single-arm-dumbbell-row": ["band-seated-row", "inverted-row"],
  "band-lat-pulldown": ["inverted-row", "assisted-pull-up"],
  "dumbbell-pullover": ["band-lat-pulldown"],
  "dumbbell-curl": ["band-curl"],
  "hammer-curl": ["band-curl"],
  "overhead-dumbbell-extension": ["band-pushdown"],
  "dumbbell-goblet-squat": ["bodyweight-squat", "tempo-squat", "split-squat"],
  "dumbbell-romanian-deadlift": ["glute-bridge", "single-leg-glute-bridge"],
  "hip-thrust": ["single-leg-glute-bridge"],
  "crunch": ["reverse-crunch", "dead-bug"],
  "band-crunch": ["reverse-crunch"],
  "band-pallof-press": ["dead-bug", "bird-dog"],
  "farmers-carry": ["front-plank"],
};

export function hybridOptionsFor(slug: string): string[] {
  return HYBRID_SUBSTITUTIONS[slug] ?? [];
}
