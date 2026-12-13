/**
 * Recovery-aware readiness. Deliberately refuses to invent a score when the
 * user has not logged enough data.
 */

export type RecoveryDay = {
  date: string;
  sleepHours: number | null;
  sleepQuality: number | null;
  soreness: number | null;
  energy: number | null;
  restDay: boolean;
};

export type ReadinessFactor = {
  label: string;
  detail: string;
  impact: number;
};

export type Readiness = {
  score: number | null;
  band: "primed" | "ready" | "moderate" | "under_recovered" | "unknown";
  label: string;
  factors: ReadinessFactor[];
  daysOfData: number;
  summary: string;
};

const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export function computeReadiness(input: {
  recovery: RecoveryDay[];
  completedSessionsThisWeek: number;
  plannedSessionsThisWeek: number;
  medicalBlocked: boolean;
}): Readiness {
  const recent = input.recovery.slice(0, 7);
  const sleepHours = average(
    recent.map((d) => d.sleepHours).filter((v): v is number => typeof v === "number"),
  );
  const sleepQuality = average(
    recent.map((d) => d.sleepQuality).filter((v): v is number => typeof v === "number"),
  );
  const soreness = average(recent.map((d) => d.soreness).filter((v): v is number => typeof v === "number"));
  const energy = average(recent.map((d) => d.energy).filter((v): v is number => typeof v === "number"));
  const daysOfData = recent.filter(
    (d) =>
      d.sleepHours != null ||
      d.sleepQuality != null ||
      d.energy != null ||
      d.soreness != null,
  ).length;

  if (daysOfData < 2) {
    return {
      score: null,
      band: "unknown",
      label: "Not enough recovery data",
      factors: [],
      daysOfData,
      summary:
        "Log sleep, soreness and energy for at least two days to generate a training-readiness score. The app will not guess.",
    };
  }

  let score = 55;
  const factors: ReadinessFactor[] = [];

  if (sleepHours != null) {
    const impact = sleepHours >= 7.5 ? 15 : sleepHours >= 7 ? 9 : sleepHours >= 6 ? 0 : -14;
    score += impact;
    factors.push({
      label: "Sleep duration",
      detail: `${sleepHours.toFixed(1)} h average over ${recent.length} logged days`,
      impact,
    });
  }
  if (sleepQuality != null) {
    const impact = Math.round((sleepQuality - 3) * 5);
    score += impact;
    factors.push({ label: "Sleep quality", detail: `${sleepQuality.toFixed(1)} / 5 average`, impact });
  }
  if (soreness != null) {
    const impact = Math.round((3 - soreness) * 6);
    score += impact;
    factors.push({ label: "Muscle soreness", detail: `${soreness.toFixed(1)} / 5 average`, impact });
  }
  if (energy != null) {
    const impact = Math.round((energy - 3) * 6);
    score += impact;
    factors.push({ label: "Energy", detail: `${energy.toFixed(1)} / 5 average`, impact });
  }

  const planned = Math.max(1, input.plannedSessionsThisWeek);
  const loadRatio = input.completedSessionsThisWeek / planned;
  if (loadRatio >= 1) {
    score -= 8;
    factors.push({
      label: "Weekly training load",
      detail: `${input.completedSessionsThisWeek} of ${planned} sessions already completed`,
      impact: -8,
    });
  }

  score = Math.max(10, Math.min(98, Math.round(score)));

  const band: Readiness["band"] =
    score >= 82 ? "primed" : score >= 66 ? "ready" : score >= 50 ? "moderate" : "under_recovered";
  let label =
    band === "primed"
      ? "Primed"
      : band === "ready"
        ? "Ready to train"
        : band === "moderate"
          ? "Moderate — trim a set"
          : "Under-recovered";

  let summary =
    band === "primed"
      ? "Recovery markers support the planned session. Keep technique strict."
      : band === "ready"
        ? "Recovery is adequate. Follow the planned volume and stop a rep or two short of failure."
        : band === "moderate"
          ? "Sleep, soreness or energy is not fully restored. Drop one set per exercise and keep RIR at 3."
          : "Recovery markers are poor. Prefer a walk, mobility and sleep; move the session if you can.";

  if (input.medicalBlocked) {
    summary += " Upper-body loading is still medically gated, so only permitted movements count as trainable.";
  }

  if (band === "under_recovered") label = "Under-recovered";

  return { score, band, label, factors, daysOfData, summary };
}
