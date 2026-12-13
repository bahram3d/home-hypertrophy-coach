/**
 * Deterministic 12-week program template.
 *
 * The weekly split (Mon chest/tri, Tue walk, Wed back/bi, Thu recovery,
 * Fri shoulders/arms, Sat legs/core, Sun rest) is a starting structure, not a
 * prescription. Volume and effort rise across three four-week phases, with
 * consolidation weeks at 4 and 8, and week 12 trims volume so progress can be
 * expressed rather than chased.
 */

export type PlannedExercise = {
  slug: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  tempo: string;
  targetRir: number;
  notes?: string;
};

export type PlannedDay = {
  week: number;
  dayOfWeek: number;
  type: "training" | "recovery" | "rest";
  title: string;
  focus: string;
  notes?: string;
  exercises: PlannedExercise[];
};

export type PhaseTemplate = {
  number: number;
  name: string;
  startWeek: number;
  endWeek: number;
  objectives: string[];
  description: string;
  volumeNote: string;
  intensityNote: string;
};

export const PHASES: PhaseTemplate[] = [
  {
    number: 1,
    name: "Foundation",
    startWeek: 1,
    endWeek: 4,
    objectives: [
      "Establish exercise technique with controlled repetitions",
      "Build a consistent training habit around the weekly split",
      "Set a baseline for performance, body weight and measurements",
      "Monitor recovery and step count before adding volume",
    ],
    description:
      "Two working sets per movement, reps left in reserve, and no advanced intensity techniques. The goal is repeatable technique and honest data, not fatigue.",
    volumeNote: "2 working sets per exercise",
    intensityNote: "RIR 3 · never train to failure",
  },
  {
    number: 2,
    name: "Progressive Overload",
    startWeek: 5,
    endWeek: 8,
    objectives: [
      "Add repetitions where technique stays consistent",
      "Increase resistance when the rep ceiling is reached cleanly",
      "Track performance set by set and compare with previous sessions",
      "Adjust volume based on recovery data",
    ],
    description:
      "A third set is added to the main movements and effort moves closer to failure. Week 8 consolidates with reduced volume before the final phase.",
    volumeNote: "3 working sets on main movements",
    intensityNote: "RIR 2 on compounds · RIR 1–2 on isolations",
  },
  {
    number: 3,
    name: "Hypertrophy Development",
    startWeek: 9,
    endWeek: 12,
    objectives: [
      "Optimise weekly volume across all muscle groups",
      "Improve execution quality under meaningful effort",
      "Progress resistance and repetitions record by record",
      "Evaluate strength and physique changes against week 1",
    ],
    description:
      "Volume peaks, exercise variations get slightly harder, and the last week is used to evaluate progress rather than chase fatigue.",
    volumeNote: "3–4 working sets per exercise",
    intensityNote: "RIR 1–2 · technique must hold before any load increase",
  },
];

export function phaseForWeek(week: number): PhaseTemplate {
  return PHASES.find((p) => week >= p.startWeek && week <= p.endWeek) ?? PHASES[0];
}

export function isConsolidationWeek(week: number) {
  return week === 4 || week === 8 || week === 12;
}

type ExercisePlan = {
  slug: string;
  sets: number;
  repMin: number;
  repMax: number;
  rest: number;
  tempo?: string;
  note?: string;
};

const SPLIT: {
  dayOfWeek: number;
  type: "training" | "recovery" | "rest";
  title: string;
  focus: string;
  byPhase: Record<number, ExercisePlan[]>;
  notes?: string;
}[] = [
  {
    dayOfWeek: 1,
    type: "training",
    title: "Chest & Triceps",
    focus: "Horizontal pressing, chest isolation, elbow extension",
    byPhase: {
      1: [
        { slug: "incline-push-up", sets: 2, repMin: 10, repMax: 15, rest: 90, note: "Leave 3 reps in reserve and own every rep." },
        { slug: "dumbbell-floor-press", sets: 2, repMin: 10, repMax: 12, rest: 120 },
        { slug: "dumbbell-floor-fly", sets: 2, repMin: 12, repMax: 15, rest: 90 },
        { slug: "band-pushdown", sets: 2, repMin: 12, repMax: 20, rest: 60 },
      ],
      2: [
        { slug: "dumbbell-floor-press", sets: 3, repMin: 8, repMax: 12, rest: 120 },
        { slug: "incline-push-up", sets: 3, repMin: 10, repMax: 18, rest: 90 },
        { slug: "dumbbell-floor-fly", sets: 2, repMin: 12, repMax: 15, rest: 90 },
        { slug: "overhead-dumbbell-extension", sets: 2, repMin: 10, repMax: 15, rest: 90 },
        { slug: "band-pushdown", sets: 2, repMin: 15, repMax: 20, rest: 60 },
      ],
      3: [
        { slug: "dumbbell-floor-press", sets: 3, repMin: 6, repMax: 10, rest: 150 },
        { slug: "push-up", sets: 3, repMin: 8, repMax: 15, rest: 120, tempo: "3-1-1-0" },
        { slug: "dumbbell-floor-fly", sets: 3, repMin: 12, repMax: 15, rest: 90 },
        { slug: "overhead-dumbbell-extension", sets: 3, repMin: 10, repMax: 12, rest: 90 },
        { slug: "band-pushdown", sets: 2, repMin: 15, repMax: 20, rest: 60 },
      ],
    },
  },
  {
    dayOfWeek: 2,
    type: "recovery",
    title: "Recovery Walk",
    focus: "Low-intensity walking and shoulder mobility within comfort",
    notes: "Aim for a relaxed 10–20 minute walk. This is not a cardio test.",
    byPhase: { 1: [], 2: [], 3: [] },
  },
  {
    dayOfWeek: 3,
    type: "training",
    title: "Back & Biceps",
    focus: "Horizontal pulling, vertical pull, elbow flexion",
    byPhase: {
      1: [
        { slug: "single-arm-dumbbell-row", sets: 2, repMin: 10, repMax: 12, rest: 90, note: "Right side leads; match reps on the left within comfort." },
        { slug: "band-lat-pulldown", sets: 2, repMin: 10, repMax: 15, rest: 90 },
        { slug: "dumbbell-curl", sets: 2, repMin: 10, repMax: 15, rest: 60 },
        { slug: "hammer-curl", sets: 2, repMin: 10, repMax: 15, rest: 60 },
      ],
      2: [
        { slug: "single-arm-dumbbell-row", sets: 3, repMin: 8, repMax: 12, rest: 120 },
        { slug: "band-lat-pulldown", sets: 3, repMin: 10, repMax: 15, rest: 90 },
        { slug: "dumbbell-pullover", sets: 2, repMin: 10, repMax: 12, rest: 90 },
        { slug: "dumbbell-curl", sets: 2, repMin: 10, repMax: 12, rest: 60 },
        { slug: "band-curl", sets: 2, repMin: 15, repMax: 20, rest: 60 },
      ],
      3: [
        { slug: "dumbbell-bent-over-row", sets: 3, repMin: 8, repMax: 10, rest: 150 },
        { slug: "band-lat-pulldown", sets: 3, repMin: 10, repMax: 15, rest: 90 },
        { slug: "single-arm-dumbbell-row", sets: 2, repMin: 10, repMax: 12, rest: 90 },
        { slug: "dumbbell-curl", sets: 3, repMin: 10, repMax: 12, rest: 60 },
        { slug: "incline-dumbbell-curl", sets: 2, repMin: 10, repMax: 12, rest: 60 },
      ],
    },
  },
  {
    dayOfWeek: 4,
    type: "recovery",
    title: "Recovery",
    focus: "Rest, mobility, and preparation for the second upper-body day",
    notes: "Keep the shoulder moving gently if your clinician allows it. No loading.",
    byPhase: { 1: [], 2: [], 3: [] },
  },
  {
    dayOfWeek: 5,
    type: "training",
    title: "Shoulders & Arms",
    focus: "Vertical pressing, lateral and rear delts, arm isolation",
    byPhase: {
      1: [
        { slug: "dumbbell-overhead-press", sets: 2, repMin: 8, repMax: 12, rest: 120 },
        { slug: "dumbbell-lateral-raise", sets: 2, repMin: 12, repMax: 20, rest: 60 },
        { slug: "band-face-pull", sets: 2, repMin: 15, repMax: 20, rest: 60 },
        { slug: "band-pushdown", sets: 2, repMin: 12, repMax: 20, rest: 60 },
      ],
      2: [
        { slug: "dumbbell-overhead-press", sets: 3, repMin: 8, repMax: 12, rest: 120 },
        { slug: "dumbbell-lateral-raise", sets: 3, repMin: 12, repMax: 20, rest: 60 },
        { slug: "dumbbell-rear-delt-fly", sets: 2, repMin: 12, repMax: 20, rest: 60 },
        { slug: "hammer-curl", sets: 2, repMin: 10, repMax: 15, rest: 60 },
        { slug: "overhead-dumbbell-extension", sets: 2, repMin: 10, repMax: 15, rest: 90 },
      ],
      3: [
        { slug: "dumbbell-overhead-press", sets: 3, repMin: 6, repMax: 10, rest: 150 },
        { slug: "band-lateral-raise", sets: 3, repMin: 15, repMax: 20, rest: 60 },
        { slug: "dumbbell-rear-delt-fly", sets: 3, repMin: 12, repMax: 20, rest: 60 },
        { slug: "dumbbell-curl", sets: 2, repMin: 10, repMax: 12, rest: 60 },
        { slug: "overhead-dumbbell-extension", sets: 2, repMin: 10, repMax: 12, rest: 90 },
        { slug: "band-face-pull", sets: 2, repMin: 15, repMax: 20, rest: 60 },
      ],
    },
  },
  {
    dayOfWeek: 6,
    type: "training",
    title: "Legs & Core",
    focus: "Squat, hinge, unilateral work, calves, trunk",
    byPhase: {
      1: [
        { slug: "bodyweight-squat", sets: 2, repMin: 12, repMax: 20, rest: 90 },
        { slug: "glute-bridge", sets: 2, repMin: 12, repMax: 20, rest: 60 },
        { slug: "standing-calf-raise", sets: 2, repMin: 12, repMax: 20, rest: 45 },
        { slug: "dead-bug", sets: 2, repMin: 6, repMax: 8, rest: 45 },
        { slug: "front-plank", sets: 2, repMin: 20, repMax: 40, rest: 45, tempo: "isometric", note: "Reps here mean seconds held." },
      ],
      2: [
        { slug: "dumbbell-goblet-squat", sets: 3, repMin: 10, repMax: 15, rest: 120 },
        { slug: "dumbbell-romanian-deadlift", sets: 3, repMin: 8, repMax: 12, rest: 120 },
        { slug: "reverse-lunge", sets: 2, repMin: 8, repMax: 12, rest: 90 },
        { slug: "hip-thrust", sets: 2, repMin: 10, repMax: 15, rest: 90 },
        { slug: "standing-calf-raise", sets: 3, repMin: 12, repMax: 20, rest: 45 },
        { slug: "front-plank", sets: 2, repMin: 30, repMax: 45, rest: 45, tempo: "isometric", note: "Reps here mean seconds held." },
      ],
      3: [
        { slug: "dumbbell-goblet-squat", sets: 3, repMin: 8, repMax: 12, rest: 150 },
        { slug: "dumbbell-romanian-deadlift", sets: 3, repMin: 8, repMax: 10, rest: 120 },
        { slug: "step-up", sets: 3, repMin: 8, repMax: 12, rest: 90 },
        { slug: "hip-thrust", sets: 3, repMin: 10, repMax: 15, rest: 90 },
        { slug: "single-leg-calf-raise", sets: 3, repMin: 10, repMax: 15, rest: 45 },
        { slug: "dead-bug", sets: 2, repMin: 8, repMax: 10, rest: 45 },
        { slug: "side-plank", sets: 2, repMin: 15, repMax: 30, rest: 45, tempo: "isometric", note: "Reps here mean seconds held." },
      ],
    },
  },
  {
    dayOfWeek: 7,
    type: "rest",
    title: "Rest",
    focus: "Full rest. Sleep, eat, walk if it feels good.",
    notes: "Do not add a make-up session here. Recovery is programmed.",
    byPhase: { 1: [], 2: [], 3: [] },
  },
];

export function buildProgramDays(): PlannedDay[] {
  const days: PlannedDay[] = [];
  for (let week = 1; week <= 12; week += 1) {
    const phase = phaseForWeek(week);
    const consolidation = isConsolidationWeek(week);
    for (const template of SPLIT) {
      const plans = template.byPhase[phase.number] ?? [];
      const exercises: PlannedExercise[] = plans.map((plan) => {
        const sets = consolidation ? Math.max(1, plan.sets - 1) : plan.sets;
        return {
          slug: plan.slug,
          sets,
          repMin: plan.repMin,
          repMax: plan.repMax,
          restSeconds: plan.rest,
          tempo: plan.tempo ?? (phase.number === 1 ? "3-1-1-0" : phase.number === 2 ? "3-0-1-0" : "2-1-1-0"),
          targetRir: consolidation ? Math.min(4, phase.number + 1) : phase.number === 1 ? 3 : phase.number === 2 ? 2 : 1,
          notes: plan.note,
        };
      });
      days.push({
        week,
        dayOfWeek: template.dayOfWeek,
        type: template.type,
        title: template.title,
        focus: template.focus,
        notes: consolidation
          ? `${template.notes ? template.notes + " " : ""}Consolidation week: volume reduced by one set per exercise to absorb the previous block.`
          : template.notes,
        exercises,
      });
    }
  }
  return days;
}

/** Suggested substitutions by exercise slug. */
export const SUBSTITUTIONS: Record<string, string[]> = {
  "push-up": ["incline-push-up", "band-chest-press"],
  "incline-push-up": ["push-up", "band-chest-press"],
  "dumbbell-floor-press": ["band-chest-press", "push-up"],
  "dumbbell-floor-fly": ["band-chest-press"],
  "band-chest-press": ["incline-push-up"],
  "dumbbell-bent-over-row": ["single-arm-dumbbell-row", "band-seated-row"],
  "single-arm-dumbbell-row": ["band-seated-row", "dumbbell-bent-over-row"],
  "band-seated-row": ["single-arm-dumbbell-row"],
  "band-lat-pulldown": ["band-seated-row", "dumbbell-pullover"],
  "dumbbell-pullover": ["band-lat-pulldown"],
  "dumbbell-overhead-press": ["band-overhead-press", "dumbbell-lateral-raise"],
  "band-overhead-press": ["dumbbell-overhead-press"],
  "dumbbell-lateral-raise": ["band-lateral-raise"],
  "band-lateral-raise": ["dumbbell-lateral-raise"],
  "dumbbell-rear-delt-fly": ["band-face-pull"],
  "band-face-pull": ["dumbbell-rear-delt-fly"],
  "pike-push-up": ["dumbbell-overhead-press"],
  "dumbbell-curl": ["band-curl", "hammer-curl"],
  "hammer-curl": ["dumbbell-curl", "band-curl"],
  "band-curl": ["dumbbell-curl"],
  "incline-dumbbell-curl": ["dumbbell-curl"],
  "overhead-dumbbell-extension": ["band-pushdown"],
  "band-pushdown": ["overhead-dumbbell-extension"],
  "dumbbell-kickback": ["band-pushdown"],
  "bench-dip": ["band-pushdown"],
  "close-grip-push-up": ["dumbbell-floor-press"],
  "dumbbell-goblet-squat": ["bodyweight-squat", "wall-sit"],
  "bodyweight-squat": ["dumbbell-goblet-squat"],
  "reverse-lunge": ["step-up"],
  "step-up": ["reverse-lunge"],
  "wall-sit": ["bodyweight-squat"],
  "dumbbell-romanian-deadlift": ["single-leg-rdl", "glute-bridge"],
  "single-leg-rdl": ["glute-bridge"],
  "band-leg-curl": ["glute-bridge"],
  "glute-bridge": ["hip-thrust"],
  "hip-thrust": ["glute-bridge"],
  "standing-calf-raise": ["seated-calf-raise", "single-leg-calf-raise"],
  "single-leg-calf-raise": ["standing-calf-raise"],
  "seated-calf-raise": ["standing-calf-raise"],
  "front-plank": ["dead-bug"],
  "side-plank": ["dead-bug"],
  "dead-bug": ["front-plank"],
  "crunch": ["dead-bug"],
  "reverse-crunch": ["dead-bug"],
  "band-crunch": ["crunch"],
  "bird-dog": ["dead-bug"],
  "band-pallof-press": ["dead-bug"],
  "nordic-curl-negative": ["band-leg-curl"],
  "farmers-carry": ["dumbbell-wrist-curl"],
  "dumbbell-wrist-curl": ["reverse-curl"],
  "reverse-curl": ["dumbbell-curl"],
  "band-lateral-walk": ["glute-bridge"],
  "glute-kickback": ["glute-bridge"],
};
