"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { toJson } from "@/lib/json";
import { GOALS, EXPERIENCE_LEVELS } from "@/lib/constants";

export type SettingsActionState = { ok: boolean; error?: string; message?: string };

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  age: z.coerce.number().int().min(16).max(90),
  sex: z.enum(["male", "female", "other"]),
  heightCm: z.coerce.number().min(120).max(230),
  startingWeightKg: z.coerce.number().min(35).max(250),
  dailyStepBaseline: z.coerce.number().int().min(0).max(40000),
  experience: z.enum(EXPERIENCE_LEVELS.map((level) => level.value) as [string, ...string[]]),
  goal: z.enum(GOALS.map((goal) => goal.value) as [string, ...string[]]),
  unitSystem: z.enum(["metric", "imperial"]),
  availableDays: z.array(z.number().int().min(1).max(7)).min(2, "Select at least two training days"),
});

export async function updateProfileAction(formData: FormData): Promise<SettingsActionState> {
  const user = await requireActionUser();
  const days = formData.getAll("availableDays").map((value) => Number(value));
  const parsed = profileSchema.safeParse({
    ...Object.fromEntries(formData.entries()),
    availableDays: days,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the profile values." };
  const data = parsed.data;

  await db.user.update({ where: { id: user.id }, data: { name: data.name } });
  await db.userProfile.update({
    where: { userId: user.id },
    data: {
      age: data.age,
      sex: data.sex,
      heightCm: data.heightCm,
      startingWeightKg: data.startingWeightKg,
      dailyStepBaseline: data.dailyStepBaseline,
      experience: data.experience,
      goal: data.goal,
      unitSystem: data.unitSystem,
      availableDays: toJson([...new Set(data.availableDays)].sort()),
    },
  });

  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated." };
}

const modeSchema = z.object({
  trainingMode: z.enum(["standard", "heavy_duty", "blood_and_guts"]),
});

export async function updateTrainingModeAction(formData: FormData): Promise<SettingsActionState> {
  const user = await requireActionUser();
  const parsed = modeSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: "Choose a valid training mode." };
  await db.userProfile.update({ where: { userId: user.id }, data: { trainingMode: parsed.data.trainingMode } });
  revalidatePath("/settings");
  revalidatePath("/");
  revalidatePath("/philosophy");
  return { ok: true, message: "Training mode updated." };
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(10, "Use at least 10 characters"),
    confirmPassword: z.string().min(1, "Confirm the new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "The new passwords do not match",
    path: ["confirmPassword"],
  });

export async function changePasswordAction(formData: FormData): Promise<SettingsActionState> {
  const sessionUser = await requireActionUser();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the password fields." };

  const user = await db.user.findUnique({ where: { id: sessionUser.id } });
  if (!user) return { ok: false, error: "Account not found." };
  if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return { ok: false, error: "Current password is incorrect." };
  }
  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db.user.update({ where: { id: user.id }, data: { passwordHash } });
  // Invalidate other sessions for safety.
  await db.authSession.deleteMany({ where: { userId: user.id, id: { not: sessionUser.sessionId } } });
  return { ok: true, message: "Password changed. Other devices were signed out." };
}
