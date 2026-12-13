"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { resetProgramForUser } from "@/lib/program-builder";
import { todayUTC } from "@/lib/dates";

const itemSchema = z.object({
  id: z.string().optional(),
  exerciseId: z.string().min(1),
  sets: z.number().int().min(1).max(10),
  repMin: z.number().int().min(1).max(100),
  repMax: z.number().int().min(1).max(120),
  restSeconds: z.number().int().min(15).max(600),
  targetRir: z.number().int().min(0).max(6),
  tempo: z.string().trim().min(3).max(24),
  notes: z.string().trim().max(500).optional(),
});

const updateSchema = z.object({
  dayId: z.string().min(1),
  items: z.array(itemSchema).min(1).max(12),
});

export async function updateWorkoutDayAction(input: z.input<typeof updateSchema>) {
  const user = await requireActionUser();
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the exercise values." };
  }
  const { dayId, items } = parsed.data;
  if (items.some((item) => item.repMin > item.repMax)) {
    return { ok: false, error: "Rep minimum cannot be greater than the maximum." };
  }

  const day = await db.workoutDay.findUnique({
    where: { id: dayId },
    include: { program: true, exercises: true },
  });
  if (!day || day.program.userId !== user.id) return { ok: false, error: "Workout day not found." };

  const exerciseIds = [...new Set(items.map((item) => item.exerciseId))];
  const validExercises = await db.exercise.findMany({ where: { id: { in: exerciseIds } }, select: { id: true } });
  if (validExercises.length !== exerciseIds.length) {
    return { ok: false, error: "One of the selected exercises no longer exists." };
  }

  const keptIds = new Set(items.map((item) => item.id).filter(Boolean) as string[]);
  await db.workoutDayExercise.deleteMany({
    where: { workoutDayId: day.id, id: { notIn: [...keptIds] } },
  });

  for (const [index, item] of items.entries()) {
    if (item.id && day.exercises.some((existing) => existing.id === item.id)) {
      await db.workoutDayExercise.update({
        where: { id: item.id },
        data: {
          order: index + 1,
          exerciseId: item.exerciseId,
          sets: item.sets,
          repMin: item.repMin,
          repMax: item.repMax,
          restSeconds: item.restSeconds,
          targetRir: item.targetRir,
          tempo: item.tempo,
          notes: item.notes ?? null,
        },
      });
    } else {
      await db.workoutDayExercise.create({
        data: {
          workoutDayId: day.id,
          exerciseId: item.exerciseId,
          order: index + 1,
          sets: item.sets,
          repMin: item.repMin,
          repMax: item.repMax,
          restSeconds: item.restSeconds,
          targetRir: item.targetRir,
          tempo: item.tempo,
          notes: item.notes ?? null,
          substitutes: "[]",
        },
      });
    }
  }

  revalidatePath("/program");
  revalidatePath("/");
  return { ok: true };
}

export async function resetProgramAction() {
  const user = await requireActionUser();
  await resetProgramForUser(user.id, new Date());
  revalidatePath("/", "layout");
  redirect("/program");
}

export async function updateProgramStartDateAction(formData: FormData) {
  const user = await requireActionUser();
  const dateString = String(formData.get("startDate") ?? "");
  const date = new Date(`${dateString}T00:00:00`);
  if (!dateString || Number.isNaN(date.getTime())) {
    return { ok: false, error: "Enter a valid start date." };
  }
  const program = await db.workoutProgram.findFirst({ where: { userId: user.id, isActive: true } });
  if (!program) return { ok: false, error: "No active program." };
  await db.workoutProgram.update({ where: { id: program.id }, data: { startDate: date } });
  revalidatePath("/program");
  revalidatePath("/");
  return { ok: true };
}

export async function setActiveProgramWeekAction(week: number) {
  const user = await requireActionUser();
  const program = await db.workoutProgram.findFirst({ where: { userId: user.id, isActive: true } });
  if (!program) return { ok: false, error: "No active program." };
  if (week < 1 || week > 12) return { ok: false, error: "Week must be between 1 and 12." };
  const start = todayUTC();
  start.setUTCDate(start.getUTCDate() - (week - 1) * 7);
  await db.workoutProgram.update({ where: { id: program.id }, data: { startDate: start } });
  revalidatePath("/program");
  revalidatePath("/");
  return { ok: true };
}
