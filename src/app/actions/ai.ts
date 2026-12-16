"use server";

import { requireActionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiConfigured, generateAiBrief } from "@/lib/ai";
import { getMedicalContext } from "@/lib/medical-service";
import { computeReadiness } from "@/lib/readiness";
import { normalizeMuscle } from "@/lib/anatomy";
import { parseList } from "@/lib/json";
import { phaseForWeek } from "@/lib/program-template";
import {
  currentWeekNumber,
  dayKey,
  dayKeyToDate,
  formatDay,
  isoWeekday,
  mondayOfWeek,
  todayUTC,
} from "@/lib/dates";

export type AiBriefState = { ok: boolean; text?: string; error?: string };

const DAY_MS = 86_400_000;
const COOLDOWN_MS = 15_000;

// One brief per user per 15 seconds. This is a small guard, not a billing system.
const lastRequestAt = new Map<string, number>();

/** Collect a compact, factual summary of the signed-in user's data. */
async function buildFacts(userId: string, name: string): Promise<string> {
  const today = todayUTC();
  const weekStart = dayKeyToDate(mondayOfWeek(dayKey()));
  const since28 = new Date(today.getTime() - 28 * DAY_MS);

  const program = await db.workoutProgram.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: "desc" },
  });
  const week = program ? currentWeekNumber(program.startDate) : 1;
  const phase = program ? phaseForWeek(week) : null;

  const [recovery, weekSessions, allWeekDays, sets, measurements, medical, todayDay] =
    await Promise.all([
      db.recoveryEntry.findMany({
        where: { userId, date: { gte: new Date(today.getTime() - 8 * DAY_MS) } },
        orderBy: { date: "desc" },
      }),
      db.workoutSession.findMany({
        where: { userId, startedAt: { gte: weekStart } },
        select: { status: true },
      }),
      program
        ? db.workoutDay.count({ where: { programId: program.id, week, type: "training" } })
        : Promise.resolve(0),
      db.workoutSet.findMany({
        where: {
          completedAt: { gte: since28 },
          workoutExercise: { session: { userId, status: "completed" } },
        },
        select: {
          completedAt: true,
          workoutExercise: {
            select: { exercise: { select: { category: true, primaryMuscles: true } } },
          },
        },
      }),
      db.bodyMeasurement.findMany({
        where: { userId, date: { gte: new Date(today.getTime() - 120 * DAY_MS) } },
        orderBy: { date: "asc" },
      }),
      getMedicalContext(userId),
      program
        ? db.workoutDay.findUnique({
            where: {
              programId_week_dayOfWeek: {
                programId: program.id,
                week,
                dayOfWeek: isoWeekday(today),
              },
            },
          })
        : Promise.resolve(null),
    ]);

  const setsByMuscle = new Map<string, number>();
  for (const set of sets) {
    if (!set.completedAt || set.completedAt.getTime() < weekStart.getTime()) continue;
    const primary = parseList(set.workoutExercise.exercise.primaryMuscles)[0];
    const muscle = normalizeMuscle(primary ?? set.workoutExercise.exercise.category);
    setsByMuscle.set(muscle, (setsByMuscle.get(muscle) ?? 0) + 1);
  }
  const muscleLine =
    [...setsByMuscle.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([muscle, count]) => `${muscle} ${count}`)
      .join(", ") || "no completed sets";

  const completedThisWeek = weekSessions.filter((session) => session.status === "completed").length;

  const readiness = computeReadiness({
    recovery: recovery.map((entry) => ({
      date: dayKey(entry.date),
      sleepHours: entry.sleepHours,
      sleepQuality: entry.sleepQuality,
      soreness: entry.soreness,
      energy: entry.energy,
      restDay: entry.restDay,
    })),
    completedSessionsThisWeek: completedThisWeek,
    plannedSessionsThisWeek: allWeekDays || 4,
    medicalBlocked: !medical.gateOpen,
  });

  const weights = measurements.filter((row) => row.weightKg != null);
  const firstWeight = weights[0]?.weightKg ?? null;
  const lastWeight = weights.at(-1)?.weightKg ?? null;
  const weightLine =
    firstWeight != null && lastWeight != null
      ? `Body weight went from ${firstWeight} kg to ${lastWeight} kg over the last 120 days of logs.`
      : "No body weight logged in the last 120 days.";

  const restrictionLines = medical.restrictions.map((restriction) => {
    const parts = [`- ${restriction.region}`];
    if (restriction.side) parts.push(`(${restriction.side})`);
    parts.push(`: ${restriction.restrictionType}`);
    if (restriction.maxLoadKg != null) parts.push(`max load ${restriction.maxLoadKg} kg`);
    if (restriction.avoidFailure) parts.push("avoid training to failure");
    return parts.join(" ");
  });

  return [
    `Athlete: ${name}. Date: ${formatDay(today)}.`,
    program
      ? `Program: ${program.name}, week ${week} of ${program.weeks}, ${phase?.name ?? "current phase"}.`
      : "No active program.",
    todayDay
      ? `Planned today: ${todayDay.title} (${todayDay.focus}).`
      : "No training day planned today.",
    `Readiness: ${readiness.score == null ? "not enough recovery logs" : `${Math.round(readiness.score)} out of 100, ${readiness.label}`}.`,
    `Sessions completed this week: ${completedThisWeek} of ${allWeekDays} planned.`,
    `Completed working sets this week by muscle: ${muscleLine}.`,
    weightLine,
    `Medical: ${
      medical.gateOpen
        ? "clearance is recorded, the gate is open"
        : "clearance is missing, upper-body resistance loading is locked"
    }.`,
    restrictionLines.length ? `Active restrictions:\n${restrictionLines.join("\n")}` : "No active restrictions.",
    "All weights are kilograms and all lengths are centimetres.",
  ].join("\n");
}

export async function generateAiBriefAction(): Promise<AiBriefState> {
  const user = await requireActionUser();
  if (!aiConfigured()) {
    return {
      ok: false,
      error: "AI is off. Add GOOGLE_GENERATIVE_AI_API_KEY to the environment to switch it on.",
    };
  }

  const now = Date.now();
  const last = lastRequestAt.get(user.id) ?? 0;
  if (now - last < COOLDOWN_MS) {
    return { ok: false, error: "Wait a few seconds before you generate another brief." };
  }
  lastRequestAt.set(user.id, now);

  try {
    const facts = await buildFacts(user.id, user.name);
    const text = await generateAiBrief(facts);
    if (!text) return { ok: false, error: "The model returned no text. Try again." };
    return { ok: true, text };
  } catch (error) {
    console.error("AI brief failed", error);
    return { ok: false, error: "The AI service did not answer. Try again in a moment." };
  }
}
