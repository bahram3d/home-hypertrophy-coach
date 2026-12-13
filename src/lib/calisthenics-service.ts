import "server-only";

import { db } from "./db";
import { accessFor, getMedicalContext } from "./medical-service";
import type { ExerciseAccess } from "./medical";
import { PROGRESSION_TRACKS, type ProgressionTrack } from "@/content/progressions";
import { CALISTHENICS_BAND_LABELS } from "@/content/calisthenics-types";
import { CALISTHENICS_EXERCISES } from "@/content/exercises-calisthenics";
import { dayKey, dayKeyToDate, mondayOfWeek, todayUTC } from "./dates";

export type RungStatus = "confirmed" | "current" | "locked";

export type LadderRung = {
  slug: string;
  label: string;
  criteria: string;
  status: RungStatus;
  access: ExerciseAccess;
  exerciseId: string | null;
  confirmedAt: Date | null;
  note: string | null;
};

export type LadderView = {
  key: string;
  title: string;
  shortTitle: string;
  summary: string;
  unit: string;
  rungs: LadderRung[];
  current: LadderRung | null;
  confirmedCount: number;
  blocked: boolean;
};

export type CalisthenicsOverview = {
  ladders: LadderView[];
  sessionCount: number;
  sessionsThisWeek: number;
  repsThisWeek: number;
  setsThisWeek: number;
  personalRecords: { slug: string; name: string; bestReps: number; bestWeightKg: number; date: Date }[];
  upcoming: { id: string; title: string; date: Date; focus: string; exercises: string[] } | null;
  libraryCount: number;
  currentLevels: { title: string; label: string }[];
};

export function bandLabel(band: string): string {
  return CALISTHENICS_BAND_LABELS[band as keyof typeof CALISTHENICS_BAND_LABELS] ?? band;
}

/**
 * Build the ladder views from the database rows plus the medical gate.
 *
 * Status is never inferred from a finished workout. A rung is `confirmed` only
 * when the user recorded it, `current` when it is the first unconfirmed rung the
 * medical gate allows, and `locked` for everything above that.
 */
export function buildLadders(
  track: ProgressionTrack[],
  rows: { slug: string; id: string }[],
  access: Map<string, ExerciseAccess>,
  milestones: { levelSlug: string; trackKey: string; confirmedAt: Date; status: string; note?: string | null }[],
): LadderView[] {
  const idBySlug = new Map(rows.map((row) => [row.slug, row.id]));
  const confirmed = new Map(
    milestones.filter((m) => m.status === "confirmed").map((m) => [m.levelSlug, m]),
  );

  return track.map((entry) => {
    let currentAssigned = false;
    const rungs: LadderRung[] = entry.rungs.map((rung) => {
      const accessState = access.get(rung.slug) ?? {
        state: "blocked" as const,
        reasons: ["This movement is not in the library yet."],
        maxLoadKg: null,
        avoidFailure: true,
        avoidAdvanced: true,
        cleared: false,
        matchedRestrictions: [],
      };
      const milestone = confirmed.get(rung.slug) ?? null;
      const confirmedAt = milestone?.confirmedAt ?? null;
      let status: RungStatus = "locked";
      if (confirmedAt) {
        status = "confirmed";
      } else if (!currentAssigned) {
        // The ladder is strictly ordered. If the next rung is medically held,
        // it stays the current rung and every rung above it stays locked.
        status = "current";
        currentAssigned = true;
      }
      return {
        slug: rung.slug,
        label: rung.label,
        criteria: rung.criteria,
        status,
        access: accessState,
        exerciseId: idBySlug.get(rung.slug) ?? null,
        confirmedAt,
        note: milestone?.note ?? null,
      };
    });
    const currentRung = rungs.find((rung) => rung.status === "current") ?? null;
    return {
      key: entry.key,
      title: entry.title,
      shortTitle: entry.shortTitle,
      summary: entry.summary,
      unit: entry.unit,
      rungs,
      current: currentRung,
      confirmedCount: rungs.filter((rung) => rung.status === "confirmed").length,
      blocked: !currentRung || currentRung.access.state === "blocked",
    };
  });
}

export async function getCalisthenicsOverview(userId: string): Promise<CalisthenicsOverview> {
  const today = todayUTC();
  const weekStart = dayKeyToDate(mondayOfWeek(dayKey(today)));
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);

  const [medical, ladderRows, milestones, programs, weeklySets, progress] = await Promise.all([
    getMedicalContext(userId),
    db.exercise.findMany({
      where: { slug: { in: PROGRESSION_TRACKS.flatMap((track) => track.rungs.map((rung) => rung.slug)) } },
      select: { id: true, slug: true, name: true, category: true, upperBody: true },
    }),
    db.calisthenicsMilestone.findMany({ where: { userId, status: "confirmed" } }),
    db.workoutProgram.findMany({
      where: { userId, isActive: true },
      orderBy: { createdAt: "desc" },
      take: 1,
      include: {
        days: {
          where: { type: "training" },
          orderBy: [{ week: "asc" }, { dayOfWeek: "asc" }],
          include: {
            exercises: { include: { exercise: { select: { name: true, discipline: true, band: true } } } },
          },
        },
      },
    }),
    db.workoutSet.findMany({
      where: {
        completedAt: { gte: weekStart, lt: weekEnd },
        workoutExercise: { session: { userId } },
      },
      select: {
        reps: true,
        workoutExercise: { select: { exercise: { select: { discipline: true } } } },
      },
    }),
    db.exerciseProgress.findMany({
      where: { userId, exercise: { discipline: "bodyweight" } },
      include: { exercise: { select: { name: true, slug: true } } },
      orderBy: [{ bestReps: "desc" }, { date: "desc" }],
    }),
  ]);

  const access = new Map<string, ExerciseAccess>();
  for (const row of ladderRows) {
    access.set(
      row.slug,
      accessFor({ slug: row.slug, category: row.category, upperBody: row.upperBody }, medical),
    );
  }

  const ladders = buildLadders(PROGRESSION_TRACKS, ladderRows, access, milestones);

  const [sessionCount, weeklySessionCount, libraryCount] = await Promise.all([
    db.workoutSession.count({
      where: {
        userId,
        status: "completed",
        exercises: { some: { exercise: { discipline: "bodyweight" } } },
      },
    }),
    db.workoutSession.count({
      where: {
        userId,
        status: "completed",
        startedAt: { gte: weekStart, lt: weekEnd },
        exercises: { some: { exercise: { discipline: "bodyweight" } } },
      },
    }),
    db.exercise.count({ where: { band: { not: null } } }),
  ]);

  const bodyweightSets = weeklySets.filter((set) => set.workoutExercise.exercise.discipline === "bodyweight");
  const repsThisWeek = bodyweightSets.reduce((total, set) => total + (set.reps ?? 0), 0);

  const seen = new Set<string>();
  const personalRecords = progress
    .filter((row) => {
      if (seen.has(row.exercise.slug)) return false;
      seen.add(row.exercise.slug);
      return row.bestReps > 0 || row.bestWeightKg > 0;
    })
    .slice(0, 6)
    .map((row) => ({
      slug: row.exercise.slug,
      name: row.exercise.name,
      bestReps: row.bestReps,
      bestWeightKg: row.bestWeightKg,
      date: row.date,
    }));

  const program = programs[0];
  let upcoming: CalisthenicsOverview["upcoming"] = null;
  if (program) {
    const days = program.days;
    const candidates = days
      .map((day) => {
        const date = new Date(
          weekStart.getTime() +
            ((day.week - 1) * 7 + (day.dayOfWeek - 1)) * 86_400_000,
        );
        return { day, date };
      })
      .filter((entry) => entry.date.getTime() >= today.getTime())
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    for (const entry of candidates) {
      const bodyweightNames = entry.day.exercises
        .filter((item) => item.exercise.discipline === "bodyweight")
        .map((item) => item.exercise.name);
      if (bodyweightNames.length) {
        upcoming = {
          id: entry.day.id,
          title: entry.day.title,
          date: entry.date,
          focus: entry.day.focus,
          exercises: bodyweightNames,
        };
        break;
      }
    }
  }

  return {
    ladders,
    sessionCount,
    sessionsThisWeek: weeklySessionCount,
    repsThisWeek,
    setsThisWeek: bodyweightSets.length,
    personalRecords,
    upcoming,
    libraryCount,
    currentLevels: ladders
      .filter((ladder) => ladder.current && !ladder.blocked)
      .map((ladder) => ({ title: ladder.shortTitle, label: ladder.current!.label })),
  };
}

export const CALISTHENICS_CATEGORY_COUNT = CALISTHENICS_EXERCISES.length;
