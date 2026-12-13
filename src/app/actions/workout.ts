"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { getMedicalContext, accessFor } from "@/lib/medical-service";
import { setVolumeKg } from "@/lib/progression";
import { todayUTC } from "@/lib/dates";

export type ActionState = { ok: boolean; error?: string; message?: string };

/** Create (or resume) a session for a planned workout day. */
export async function startWorkoutAction(formData: FormData): Promise<ActionState> {
  const user = await requireActionUser();
  const workoutDayId = String(formData.get("workoutDayId") ?? "");
  if (!workoutDayId) return { ok: false, error: "Missing workout day." };

  const day = await db.workoutDay.findUnique({
    where: { id: workoutDayId },
    include: {
      program: true,
      exercises: { include: { exercise: true }, orderBy: { order: "asc" } },
    },
  });
  if (!day || day.program.userId !== user.id) return { ok: false, error: "Workout not found." };
  if (day.type !== "training") return { ok: false, error: "This day is not a training day." };

  const existing = await db.workoutSession.findFirst({
    where: {
      userId: user.id,
      workoutDayId: day.id,
      status: { in: ["active", "paused"] },
    },
    orderBy: { startedAt: "desc" },
  });
  if (existing) redirect(`/tracker/${existing.id}`);

  const medical = await getMedicalContext(user.id);

  const created = await db.workoutSession.create({
    data: {
      userId: user.id,
      programId: day.programId,
      workoutDayId: day.id,
      week: day.week,
      dayOfWeek: day.dayOfWeek,
      title: day.title,
      status: "active",
      exercises: {
        create: day.exercises.map((prescription) => {
          const access = accessFor(prescription.exercise, medical);
          return {
            exerciseId: prescription.exerciseId,
            order: prescription.order,
            notes: prescription.notes,
            sets: access.state === "blocked"
              ? undefined
              : {
                  create: Array.from({ length: prescription.sets }, (_, index) => ({
                    setNumber: index + 1,
                    reps: null,
                    weightKg: null,
                    rir: prescription.targetRir,
                    tempo: prescription.tempo,
                  })),
                },
          };
        }),
      },
    },
  });

  revalidatePath("/");
  revalidatePath("/tracker");
  redirect(`/tracker/${created.id}`);
}

const setSchema = z.object({
  setId: z.string().min(1),
  weightKg: z.number().min(0).max(600).nullable(),
  bandLevel: z.string().max(60).nullable().optional(),
  reps: z.number().int().min(0).max(500).nullable(),
  rir: z.number().int().min(0).max(10).nullable(),
  painScore: z.number().int().min(0).max(10).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  completed: z.boolean(),
});

export async function logSetAction(input: z.infer<typeof setSchema>): Promise<ActionState> {
  const user = await requireActionUser();
  const parsed = setSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid set data." };

  const set = await db.workoutSet.findUnique({
    where: { id: parsed.data.setId },
    include: {
      workoutExercise: {
        include: { session: true, exercise: true },
      },
    },
  });
  if (!set || set.workoutExercise.session.userId !== user.id) {
    return { ok: false, error: "Set not found." };
  }
  if (set.workoutExercise.session.status === "completed") {
    return { ok: false, error: "This session is already finished." };
  }

  const medical = await getMedicalContext(user.id);
  const access = accessFor(set.workoutExercise.exercise, medical);
  if (access.state === "blocked") {
    return {
      ok: false,
      error: "This exercise is blocked by your medical restrictions. Update Medical & Safety with clinician-cleared limits first.",
    };
  }
  if (access.maxLoadKg != null && (parsed.data.weightKg ?? 0) > access.maxLoadKg) {
    return {
      ok: false,
      error: `Your recorded restriction caps this movement at ${access.maxLoadKg} kg per side.`,
    };
  }
  if (parsed.data.completed && !parsed.data.reps) {
    return { ok: false, error: "Enter the reps performed before marking the set complete." };
  }

  await db.workoutSet.update({
    where: { id: set.id },
    data: {
      weightKg: parsed.data.weightKg,
      bandLevel: parsed.data.bandLevel ?? null,
      reps: parsed.data.reps,
      rir: parsed.data.rir,
      painScore: parsed.data.painScore ?? null,
      notes: parsed.data.notes ?? null,
      completedAt: parsed.data.completed ? (set.completedAt ?? new Date()) : null,
    },
  });

  if ((parsed.data.painScore ?? 0) > 0) {
    await db.workoutSession.update({
      where: { id: set.workoutExercise.sessionId },
      data: { painReported: true },
    });
  }

  revalidatePath(`/tracker/${set.workoutExercise.sessionId}`);
  revalidatePath("/");
  return { ok: true };
}

export async function updateExerciseNoteAction(workoutExerciseId: string, notes: string): Promise<ActionState> {
  const user = await requireActionUser();
  const item = await db.workoutExercise.findUnique({
    where: { id: workoutExerciseId },
    include: { session: true },
  });
  if (!item || item.session.userId !== user.id) return { ok: false, error: "Exercise not found." };
  if (item.session.status === "completed") return { ok: false, error: "Session already completed." };
  if (notes.length > 1000) return { ok: false, error: "Notes are limited to 1000 characters." };
  await db.workoutExercise.update({ where: { id: item.id }, data: { notes } });
  revalidatePath(`/tracker/${item.sessionId}`);
  return { ok: true };
}

export async function addSetAction(workoutExerciseId: string): Promise<ActionState> {
  const user = await requireActionUser();
  const item = await db.workoutExercise.findUnique({
    where: { id: workoutExerciseId },
    include: { session: true, sets: true },
  });
  if (!item || item.session.userId !== user.id) return { ok: false, error: "Exercise not found." };
  if (item.session.status === "completed") return { ok: false, error: "This session is finished." };
  const maxNumber = item.sets.reduce((max, s) => Math.max(max, s.setNumber), 0);
  await db.workoutSet.create({
    data: {
      workoutExerciseId: item.id,
      setNumber: maxNumber + 1,
      rir: 2,
    },
  });
  revalidatePath(`/tracker/${item.sessionId}`);
  return { ok: true };
}

export async function setSessionStatusAction(
  sessionId: string,
  status: "active" | "paused",
): Promise<ActionState> {
  const user = await requireActionUser();
  const session = await db.workoutSession.findUnique({ where: { id: sessionId } });
  if (!session || session.userId !== user.id) return { ok: false, error: "Session not found." };
  if (session.status === "completed") return { ok: false, error: "Session already completed." };
  await db.workoutSession.update({
    where: { id: sessionId },
    data: { status, pausedAt: status === "paused" ? new Date() : null },
  });
  revalidatePath(`/tracker/${sessionId}`);
  revalidatePath("/");
  return { ok: true };
}

export async function substituteExerciseAction(
  workoutExerciseId: string,
  newExerciseId: string,
): Promise<ActionState> {
  const user = await requireActionUser();
  const item = await db.workoutExercise.findUnique({
    where: { id: workoutExerciseId },
    include: { session: { include: { exercises: { include: { sets: true } } } }, sets: true },
  });
  if (!item || item.session.userId !== user.id) return { ok: false, error: "Exercise not found." };
  if (item.session.status === "completed") return { ok: false, error: "Session already completed." };
  if (item.sets.some((s) => s.completedAt)) {
    return { ok: false, error: "You cannot substitute after logging sets for this exercise." };
  }
  const target = await db.exercise.findUnique({ where: { id: newExerciseId } });
  if (!target) return { ok: false, error: "Exercise not found." };

  const medical = await getMedicalContext(user.id);
  const access = accessFor(target, medical);
  if (access.state === "blocked") {
    return { ok: false, error: "That substitution is blocked by your medical restrictions." };
  }

  await db.workoutExercise.update({
    where: { id: item.id },
    data: {
      exerciseId: target.id,
      substitutedFor: item.substitutedFor ?? item.exerciseId,
    },
  });
  revalidatePath(`/tracker/${item.sessionId}`);
  return { ok: true, message: `Switched to ${target.name}.` };
}

export async function skipExerciseAction(workoutExerciseId: string, skipped: boolean): Promise<ActionState> {
  const user = await requireActionUser();
  const item = await db.workoutExercise.findUnique({
    where: { id: workoutExerciseId },
    include: { session: true },
  });
  if (!item || item.session.userId !== user.id) return { ok: false, error: "Exercise not found." };
  if (item.session.status === "completed") return { ok: false, error: "Session already completed." };
  await db.workoutExercise.update({ where: { id: item.id }, data: { skipped } });
  revalidatePath(`/tracker/${item.sessionId}`);
  return { ok: true };
}

const finishSchema = z.object({
  sessionId: z.string().min(1),
  perceivedExertion: z.number().int().min(1).max(10).nullable(),
  overallRir: z.number().int().min(0).max(10).nullable(),
  notes: z.string().max(2000).nullable(),
});

export async function finishWorkoutAction(formData: FormData): Promise<ActionState> {
  const user = await requireActionUser();
  const parsed = finishSchema.safeParse({
    sessionId: formData.get("sessionId"),
    perceivedExertion: formData.get("perceivedExertion") ? Number(formData.get("perceivedExertion")) : null,
    overallRir: formData.get("overallRir") ? Number(formData.get("overallRir")) : null,
    notes: (formData.get("notes") as string) || null,
  });
  if (!parsed.success) return { ok: false, error: "Check the session summary values." };

  const session = await db.workoutSession.findUnique({
    where: { id: parsed.data.sessionId },
    include: {
      exercises: { include: { sets: true, exercise: true } },
    },
  });
  if (!session || session.userId !== user.id) return { ok: false, error: "Session not found." };
  if (session.status === "completed") return { ok: false, error: "This session is already complete." };

  const completedSets = session.exercises.flatMap((exercise) =>
    exercise.sets.filter((s) => s.completedAt && !s.isWarmup).map((s) => ({ ...s, exercise })),
  );
  if (completedSets.length === 0) {
    return { ok: false, error: "Log at least one completed working set before finishing the session." };
  }

  await db.workoutSession.update({
    where: { id: session.id },
    data: {
      status: "completed",
      completedAt: new Date(),
      perceivedExertion: parsed.data.perceivedExertion,
      overallRir: parsed.data.overallRir,
      notes: parsed.data.notes,
    },
  });

  for (const item of session.exercises) {
    const working = item.sets.filter((s) => s.completedAt && !s.isWarmup);
    if (working.length === 0) continue;
    const bestWeight = Math.max(...working.map((s) => s.weightKg ?? 0));
    const bestReps = Math.max(...working.map((s) => s.reps ?? 0));
    const totalReps = working.reduce((sum, s) => sum + (s.reps ?? 0), 0);
    const volume = working.reduce((sum, s) => sum + setVolumeKg(s.weightKg, s.reps), 0);
    await db.exerciseProgress.create({
      data: {
        userId: user.id,
        exerciseId: item.exerciseId,
        sessionId: session.id,
        date: session.startedAt,
        bestWeightKg: bestWeight,
        bestReps,
        totalReps,
        volumeKg: volume,
        topSetSummary: `${bestWeight > 0 ? `${bestWeight} kg × ` : ""}${bestReps} reps`,
      },
    });
  }

  revalidatePath("/");
  revalidatePath("/tracker");
  revalidatePath("/progress");
  return { ok: true };
}

export async function discardSessionAction(sessionId: string): Promise<ActionState> {
  const user = await requireActionUser();
  const session = await db.workoutSession.findUnique({ where: { id: sessionId } });
  if (!session || session.userId !== user.id) return { ok: false, error: "Session not found." };
  if (session.status === "completed") return { ok: false, error: "Completed sessions cannot be discarded." };
  await db.workoutSession.delete({ where: { id: sessionId } });
  revalidatePath("/tracker");
  revalidatePath("/");
  return { ok: true };
}

export async function logStepsAction(formData: FormData): Promise<ActionState> {
  const user = await requireActionUser();
  const steps = Number(formData.get("steps"));
  if (!Number.isFinite(steps) || steps < 0 || steps > 60000) {
    return { ok: false, error: "Enter a step count between 0 and 60,000." };
  }
  const date = todayUTC();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  await db.dailyActivity.upsert({
    where: { userId_date: { userId: user.id, date } },
    update: { steps },
    create: { userId: user.id, date, steps, stepGoal: profile?.stepGoal ?? 3500 },
  });
  revalidatePath("/");
  revalidatePath("/recovery");
  return { ok: true };
}
