/**
 * Rule-based coaching recommendations.
 *
 * Every suggestion here is computed from rows the user actually logged. There
 * is no model, no external service and no prediction: each rule is readable
 * below. Medical restrictions always outrank training suggestions.
 */

export type CoachSession = { id: string; title: string; completedAt: Date };

export type CoachMuscle = {
  muscle: string;
  setsLast7: number;
  setsLast28: number;
  lastTrainedAt: Date | null;
};

export type CoachMeasurement = {
  date: Date;
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  rightArmCm: number | null;
};

export type CoachTrack = {
  key: string;
  title: string;
  currentLabel: string;
  currentSlug: string | null;
  blocked: boolean;
};

export type CoachInput = {
  today: Date;
  sessions: CoachSession[];
  muscles: CoachMuscle[];
  measurements: CoachMeasurement[];
  readiness: { score: number | null; label: string };
  medicalGateOpen: boolean;
  pendingReason: string;
  tracks: CoachTrack[];
  plannedNext: { title: string; focus: string; muscleGroups: string[] } | null;
};

export type CoachRecommendation = {
  id: string;
  kind: "medical" | "next-workout" | "volume" | "recovery" | "progression" | "measurement";
  tone: "info" | "good" | "warn";
  title: string;
  detail: string;
  href: string;
};

const DAY_MS = 86_400_000;
const MAX_ITEMS = 5;

function daysSince(date: Date | null, today: Date): number | null {
  if (!date) return null;
  return Math.floor((today.getTime() - date.getTime()) / DAY_MS);
}

function number(value: number, digits = 1): string {
  return String(Number(value.toFixed(digits)));
}

function signed(value: number, digits = 1): string {
  return `${value > 0 ? "+" : ""}${number(value, digits)}`;
}

function oldestAndNewest(
  rows: CoachMeasurement[],
  pick: (row: CoachMeasurement) => number | null,
): { oldest: number; newest: number } | null {
  const dated = rows
    .filter((row) => pick(row) != null)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  if (dated.length < 2) return null;
  return { oldest: pick(dated[0])!, newest: pick(dated[dated.length - 1])! };
}

function measurementNote(
  rows: CoachMeasurement[],
  pick: (row: CoachMeasurement) => number | null,
  options: { label: string; unit: string; minimum: number; digits: number },
): string | null {
  const pair = oldestAndNewest(rows, pick);
  if (!pair) return null;
  const delta = pair.newest - pair.oldest;
  if (Math.abs(delta) < options.minimum) return null;
  return `Your ${options.label} moved from ${number(pair.oldest, options.digits)} ${options.unit} to ${number(
    pair.newest,
    options.digits,
  )} ${options.unit}, a change of ${signed(delta, options.digits)} ${options.unit}.`;
}

const TONE_RANK: Record<CoachRecommendation["tone"], number> = { warn: 0, info: 1, good: 2 };

export function buildCoachRecommendations(input: CoachInput): CoachRecommendation[] {
  const recommendations: CoachRecommendation[] = [];

  // 1. Medical gate. Nothing that loads the upper body may be recommended while
  // the clinician clearance is missing.
  if (!input.medicalGateOpen) {
    recommendations.push({
      id: "medical-gate",
      kind: "medical",
      tone: "warn",
      title: "Upper-body loading is still gated",
      detail: input.pendingReason,
      href: "/medical",
    });
  }

  const gateOpen = input.medicalGateOpen;

  // 2. Recovery.
  const score = input.readiness.score;
  if (score != null && score < 50) {
    recommendations.push({
      id: "recovery-low-readiness",
      kind: "recovery",
      tone: "warn",
      title: "Recovery score is low today",
      detail: `Your readiness score is ${Math.round(score)} out of 100. Keep the session light or take the planned recovery day.`,
      href: "/recovery",
    });
  }

  // 3. Volume: undertrained muscles first, then excessive weekly volume.
  if (gateOpen) {
    const undertrained = input.muscles
      .filter((muscle) => {
        if (muscle.setsLast7 > 0) return false;
        const days = daysSince(muscle.lastTrainedAt, input.today);
        return days == null || days >= 10;
      })
      .slice(0, 2);

    for (const muscle of undertrained) {
      const days = daysSince(muscle.lastTrainedAt, input.today);
      const lastTrained =
        days == null ? "It has never been logged." : `It was last trained ${days} days ago.`;
      recommendations.push({
        id: `volume-undertrained-${muscle.muscle.toLowerCase().replace(/\s+/g, "-")}`,
        kind: "volume",
        tone: "info",
        title: `No ${muscle.muscle.toLowerCase()} work logged this week`,
        detail: `${muscle.muscle} has no logged sets in the last 7 days. ${lastTrained}`,
        href: "/progress",
      });
    }

    const excessive = input.muscles.find((muscle) => muscle.setsLast7 > 16);
    if (excessive) {
      recommendations.push({
        id: `volume-high-${excessive.muscle.toLowerCase().replace(/\s+/g, "-")}`,
        kind: "volume",
        tone: "warn",
        title: `${excessive.muscle} volume is high this week`,
        detail: `${excessive.setsLast7} sets are logged for ${excessive.muscle.toLowerCase()} in the last 7 days. Trim a set or two and keep the quality of the remaining work.`,
        href: "/progress",
      });
    }

    // 4. Next workout.
    if (input.plannedNext) {
      recommendations.push({
        id: "next-workout",
        kind: "next-workout",
        tone: "info",
        title: `Next session: ${input.plannedNext.title}`,
        detail: input.plannedNext.focus
          ? `The plan has ${input.plannedNext.focus.toLowerCase()}. Open the program to review the sets and the substitutions.`
          : "Open the program to review the sets and the substitutions.",
        href: "/program",
      });
    }

    // 5. Progression review.
    const track = input.tracks.find((item) => !item.blocked && item.currentLabel);
    if (track) {
      recommendations.push({
        id: `progression-${track.key}`,
        kind: "progression",
        tone: "info",
        title: `Review ${track.title.toLowerCase()}`,
        detail: `You are working on ${track.currentLabel.toLowerCase()}. Read the criteria for the next rung and record the milestone yourself only when every criterion is met.`,
        href: "/calisthenics",
      });
    }
  }

  // 6. Measurement change. Numbers only, no claims about body composition.
  const measurementParts = [
    measurementNote(input.measurements, (row) => row.weightKg, {
      label: "weight",
      unit: "kg",
      minimum: 0.5,
      digits: 1,
    }),
    measurementNote(input.measurements, (row) => row.waistCm, {
      label: "waist",
      unit: "cm",
      minimum: 1,
      digits: 1,
    }),
    measurementNote(input.measurements, (row) => row.rightArmCm, {
      label: "right arm",
      unit: "cm",
      minimum: 0.3,
      digits: 1,
    }),
  ].filter((part): part is string => Boolean(part));

  if (measurementParts.length) {
    recommendations.push({
      id: "measurement-change",
      kind: "measurement",
      tone: "good",
      title: "Measurements changed since your first log",
      detail: measurementParts.join(" "),
      href: "/progress",
    });
  }

  // 7. Nothing applies.
  if (recommendations.length === 0) {
    recommendations.push({
      id: "not-enough-data",
      kind: "measurement",
      tone: "info",
      title: "Not enough data to coach yet",
      detail:
        "Log one workout, one body measurement and one recovery entry. The coaching notes build from what you record, nothing else.",
      href: "/progress",
    });
  }

  // Medical stays first; within the rest, warnings outrank neutral notes.
  const ordered = recommendations
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      if (a.item.kind === "medical" && b.item.kind !== "medical") return -1;
      if (b.item.kind === "medical" && a.item.kind !== "medical") return 1;
      const tone = TONE_RANK[a.item.tone] - TONE_RANK[b.item.tone];
      return tone !== 0 ? tone : a.index - b.index;
    })
    .map((entry) => entry.item);

  return ordered.slice(0, MAX_ITEMS);
}
