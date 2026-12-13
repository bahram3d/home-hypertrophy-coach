"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { dayKeyToDate, parseDayKey } from "@/lib/dates";

export type RecoveryActionState = { ok: boolean; error?: string; message?: string };

const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
    z.number().int().min(min).max(max).nullable(),
  );

const recoverySchema = z.object({
  date: z.string().refine((value) => Boolean(parseDayKey(value)), "Invalid date"),
  sleepHours: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
    z.number().min(0).max(18).nullable(),
  ),
  sleepQuality: optionalInt(1, 5),
  soreness: optionalInt(1, 5),
  energy: optionalInt(1, 5),
  restingHr: optionalInt(30, 220),
  restDay: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
  notes: z.string().trim().max(1000).optional(),
});

export async function saveRecoveryEntryAction(formData: FormData): Promise<RecoveryActionState> {
  const user = await requireActionUser();
  const parsed = recoverySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the recovery values." };
  const data = parsed.data;
  if (data.sleepHours == null && data.sleepQuality == null && data.soreness == null && data.energy == null) {
    return { ok: false, error: "Record at least one recovery marker." };
  }
  const date = dayKeyToDate(data.date);
  await db.recoveryEntry.upsert({
    where: { userId_date: { userId: user.id, date } },
    update: {
      sleepHours: data.sleepHours,
      sleepQuality: data.sleepQuality,
      soreness: data.soreness,
      energy: data.energy,
      restingHr: data.restingHr,
      restDay: data.restDay,
      notes: data.notes || null,
    },
    create: {
      userId: user.id,
      date,
      sleepHours: data.sleepHours,
      sleepQuality: data.sleepQuality,
      soreness: data.soreness,
      energy: data.energy,
      restingHr: data.restingHr,
      restDay: data.restDay,
      notes: data.notes || null,
    },
  });
  revalidatePath("/recovery");
  revalidatePath("/");
  return { ok: true, message: "Recovery log saved." };
}

const goalSchema = z.object({
  stepGoal: z.coerce.number().int().min(1000).max(20000),
});

export async function updateStepGoalAction(formData: FormData): Promise<RecoveryActionState> {
  const user = await requireActionUser();
  const parsed = goalSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: "Enter a step goal between 1,000 and 20,000." };
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { ok: false, error: "Profile not found." };

  const delta = parsed.data.stepGoal - profile.stepGoal;
  if (delta > 500) {
    return {
      ok: false,
      error: "Increase the step goal gradually — no more than 500 steps at a time.",
    };
  }
  if (parsed.data.stepGoal < profile.dailyStepBaseline - 2000) {
    return { ok: false, error: "Keep the goal within a realistic range of your baseline." };
  }

  await db.userProfile.update({ where: { userId: user.id }, data: { stepGoal: parsed.data.stepGoal } });
  await db.dailyActivity.updateMany({
    where: { userId: user.id },
    data: { stepGoal: parsed.data.stepGoal },
  });
  revalidatePath("/recovery");
  revalidatePath("/");
  return { ok: true, message: "Step goal updated." };
}
