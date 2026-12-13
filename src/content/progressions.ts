/**
 * Progression ladders.
 *
 * A ladder is a fixed order of exercise slugs. Confirming a rung is a user
 * action stored in the database; nothing advances because a workout finished.
 * A rung can only be confirmed when the medical gate allows the movement.
 */

export type ProgressionRung = {
  slug: string;
  label: string;
  /** What must be true before this rung is confirmed. */
  criteria: string;
};

export type ProgressionTrack = {
  key: string;
  title: string;
  shortTitle: string;
  summary: string;
  unit: string;
  rungs: ProgressionRung[];
};

export const PROGRESSION_TRACKS: ProgressionTrack[] = [
  {
    key: "push-up",
    title: "Push-up development",
    shortTitle: "Push-up",
    summary:
      "Start at the highest hand position that keeps the shoulder comfortable, then lower it. Each step raises the share of body weight on the arms.",
    unit: "reps",
    rungs: [
      {
        slug: "wall-push-up",
        label: "Wall push-up",
        criteria: "2–3 sets of 15 clean reps with the body in one line and no shoulder pinch.",
      },
      {
        slug: "incline-push-up",
        label: "High incline push-up",
        criteria: "3 sets of 12–15 reps on a waist-high surface with steady tempo and no hip sag.",
      },
      {
        slug: "low-incline-push-up",
        label: "Low incline push-up",
        criteria: "3 sets of 10–12 reps on a knee-high surface, elbows at about 45°.",
      },
      {
        slug: "knee-push-up",
        label: "Knee push-up",
        criteria: "3 sets of 10 reps from the knees with the hips in line and a pain-free shoulder.",
      },
      {
        slug: "push-up",
        label: "Standard push-up",
        criteria: "3 sets of 8–12 full reps with the chest near the floor and no pain.",
      },
      {
        slug: "diamond-push-up",
        label: "Diamond push-up",
        criteria: "2–3 sets of 8–10 reps with the elbows tracking close and the wrists comfortable.",
      },
    ],
  },
  {
    key: "pull-up",
    title: "Pulling development",
    shortTitle: "Pull",
    summary:
      "A pull-up bar is not assumed. Bands and a table row build the same pattern until a bar is available and the arm is cleared.",
    unit: "reps",
    rungs: [
      {
        slug: "band-seated-row",
        label: "Seated band row",
        criteria: "3 sets of 15 reps with the shoulder blades moving and no elbow pain.",
      },
      {
        slug: "inverted-row",
        label: "Inverted row",
        criteria: "3 sets of 8–12 reps under a sturdy table or bar, body straight, chest to the edge.",
      },
      {
        slug: "assisted-pull-up",
        label: "Assisted pull-up",
        criteria: "3 sets of 6–8 reps with band or foot support and a controlled lower.",
      },
      {
        slug: "negative-pull-up",
        label: "Negative pull-up",
        criteria: "3 sets of 3–5 lowers of 3–5 seconds each, from the top, without dropping.",
      },
      {
        slug: "pull-up",
        label: "Pull-up",
        criteria: "3 sets of 4–6 full reps from a dead hang with no swing and no elbow pain.",
      },
      {
        slug: "chin-up",
        label: "Chin-up",
        criteria: "3 sets of 5–8 reps with an underhand grip and pain-free elbows.",
      },
    ],
  },
  {
    key: "core",
    title: "Core development",
    shortTitle: "Core",
    summary:
      "Trunk control comes before long holds. Every rung keeps the lower back flat and the ribs stacked over the pelvis.",
    unit: "reps or seconds",
    rungs: [
      {
        slug: "dead-bug",
        label: "Dead bug",
        criteria: "2–3 sets of 8 per side with the lower back pressed into the floor.",
      },
      {
        slug: "reverse-crunch",
        label: "Bent-knee reverse crunch",
        criteria: "3 sets of 12 reps with a slow lower and no swing.",
      },
      {
        slug: "bent-knee-leg-raise",
        label: "Bent-knee leg raise",
        criteria: "3 sets of 10 reps with the hips lifting only as the knees come up.",
      },
      {
        slug: "straight-leg-raise",
        label: "Straight-leg raise",
        criteria: "3 sets of 8–10 reps with straight legs and a flat lower back.",
      },
      {
        slug: "hollow-body-hold",
        label: "Hollow-body hold",
        criteria: "3 holds of 20–30 seconds with the lower back flat and steady breathing.",
      },
    ],
  },
  {
    key: "legs",
    title: "Leg development",
    shortTitle: "Legs",
    summary:
      "Squat depth and single-leg control first, then load. The pistol squat is a long project, not a week.",
    unit: "reps",
    rungs: [
      {
        slug: "bodyweight-squat",
        label: "Bodyweight squat",
        criteria: "3 sets of 15 reps to a controlled depth with the heels down.",
      },
      {
        slug: "tempo-squat",
        label: "Tempo squat",
        criteria: "3 sets of 10 reps with a 3-second lower and no bounce at the bottom.",
      },
      {
        slug: "split-squat",
        label: "Split squat",
        criteria: "3 sets of 8 per leg with the torso upright and the front knee tracking well.",
      },
      {
        slug: "bulgarian-split-squat",
        label: "Bulgarian split squat",
        criteria: "3 sets of 8 per leg with the rear foot raised and balance under control.",
      },
      {
        slug: "assisted-pistol-squat",
        label: "Assisted pistol squat",
        criteria: "3 sets of 5 per leg to a chair or rail, with no knee cave or back rounding.",
      },
    ],
  },
  {
    key: "mobility",
    title: "Mobility and flexibility",
    shortTitle: "Mobility",
    summary:
      "Mobility work is not a warm-up formality. Move only through the range your clinician allows, and never force an end range.",
    unit: "seconds",
    rungs: [
      {
        slug: "hip-mobility",
        label: "Hip mobility",
        criteria: "2 rounds of 30 seconds per side without pinching at the front of the hip.",
      },
      {
        slug: "hip-flexor-stretch",
        label: "Hip flexor stretch",
        criteria: "2 holds of 30 seconds per side with the ribs down and glute engaged.",
      },
      {
        slug: "ankle-mobility",
        label: "Ankle mobility",
        criteria: "2 rounds of 10 knee-to-wall reps per side with the heel down.",
      },
      {
        slug: "wrist-mobility",
        label: "Gentle wrist mobility",
        criteria: "2 rounds of 30 seconds with no tingling into the hand.",
      },
      {
        slug: "shoulder-mobility",
        label: "Shoulder mobility",
        criteria: "2 rounds of 30 seconds in a pain-free range, shoulder relaxed.",
      },
      {
        slug: "thoracic-rotation",
        label: "Thoracic rotation",
        criteria: "2 rounds of 6 rotations per side with the spine long.",
      },
    ],
  },
];

export function trackByKey(key: string): ProgressionTrack | undefined {
  return PROGRESSION_TRACKS.find((track) => track.key === key);
}

export function trackForSlug(slug: string): ProgressionTrack | undefined {
  return PROGRESSION_TRACKS.find((track) => track.rungs.some((rung) => rung.slug === slug));
}
