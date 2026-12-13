"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { createSession, destroySession, requireActionUser } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createProgramForUser } from "@/lib/program-builder";
import { waterTargetMl } from "@/lib/nutrition";
import { toJson } from "@/lib/json";
import { dayKeyToDate } from "@/lib/dates";

export type AuthState = { error?: string };

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(2, "Enter your name").max(80),
});

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your details" };
  }

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "Email or password is incorrect." };
  }

  await createSession(user.id);
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  redirect(profile?.onboardingCompleted ? "/" : "/onboarding");
}

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your details" };
  }

  const existing = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) return { error: "An account with that email already exists." };

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await db.user.create({
    data: {
      email: parsed.data.email,
      name: parsed.data.name,
      passwordHash,
      profile: {
        create: {
          proteinMinG: 130,
          proteinMaxG: 155,
          waterTargetMl: waterTargetMl(78),
        },
      },
      clearances: {
        create: {
          status: "pending",
          approvedMovements: toJson([]),
          confirmedByUser: false,
        },
      },
      restrictions: {
        create: {
          side: "left",
          region: "upper_limb",
          restrictionType: "pending_clearance",
          status: "active",
          avoidFailure: true,
          avoidAdvancedTechniques: true,
          guidance:
            "No upper-body resistance loading until a clinician confirms approved movements, loading limits and range-of-motion limits.",
        },
      },
    },
  });

  await createProgramForUser(user.id);
  await createSession(user.id);
  redirect("/onboarding");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

const onboardingSchema = z.object({
  age: z.coerce.number().int().min(16).max(90),
  sex: z.enum(["male", "female", "other"]),
  heightCm: z.coerce.number().min(120).max(230),
  weightKg: z.coerce.number().min(35).max(250),
  dailySteps: z.coerce.number().int().min(0).max(50000),
  experience: z.enum(["beginner", "returning", "experienced_recreational", "advanced"]),
  goal: z.enum(["build_muscle_balanced", "recomposition", "fat_loss_muscle_retention", "strength"]),
  availableDays: z.array(z.number().int().min(1).max(7)).min(2, "Select at least two training days"),
  proteinMinG: z.coerce.number().int().min(80).max(300),
  proteinMaxG: z.coerce.number().int().min(80).max(320),
  calorieTarget: z.coerce.number().int().min(1200).max(6000),
  equipment: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        category: z.string().trim().min(1),
        confirmed: z.boolean(),
        notes: z.string().trim().max(500).optional(),
      }),
    )
    .max(30),
  clearanceRequested: z.boolean(),
  clinicianName: z.string().trim().max(120).optional(),
  clearanceStatus: z.enum(["pending", "cleared", "restricted"]),
  approvedMovements: z.array(z.string()).max(60),
  loadRestriction: z.string().trim().max(500).optional(),
  romRestriction: z.string().trim().max(500).optional(),
  rehabGuidance: z.string().trim().max(1000).optional(),
  attest: z.boolean(),
});

export type OnboardingInput = {
  age: number;
  sex: "male" | "female" | "other";
  heightCm: number;
  weightKg: number;
  dailySteps: number;
  experience: "beginner" | "returning" | "experienced_recreational" | "advanced";
  goal: "build_muscle_balanced" | "recomposition" | "fat_loss_muscle_retention" | "strength";
  availableDays: number[];
  proteinMinG: number;
  proteinMaxG: number;
  calorieTarget: number;
  equipment: { name: string; category: string; confirmed: boolean; notes?: string }[];
  clearanceRequested: boolean;
  clinicianName?: string;
  clearanceStatus: "pending" | "cleared" | "restricted";
  approvedMovements: string[];
  loadRestriction?: string;
  romRestriction?: string;
  rehabGuidance?: string;
  attest: boolean;
};

export async function completeOnboardingAction(input: OnboardingInput) {
  const user = await requireActionUser();
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  }
  const data = parsed.data;

  let clearanceStatus: "pending" | "cleared" | "restricted" = "pending";
  if (data.clearanceStatus !== "pending" && data.attest && data.clinicianName) {
    clearanceStatus = data.clearanceStatus;
  }

  const proteinMin = Math.min(data.proteinMinG, data.proteinMaxG);
  const proteinMax = Math.max(data.proteinMinG, data.proteinMaxG);
  const water = waterTargetMl(data.weightKg);

  await db.userProfile.upsert({
    where: { userId: user.id },
    update: {
      age: data.age,
      sex: data.sex,
      heightCm: data.heightCm,
      startingWeightKg: data.weightKg,
      dailyStepBaseline: data.dailySteps,
      stepGoal: Math.min(data.dailySteps + 500, 12000),
      experience: data.experience,
      goal: data.goal,
      availableDays: toJson(data.availableDays),
      proteinMinG: proteinMin,
      proteinMaxG: proteinMax,
      calorieTarget: data.calorieTarget,
      waterTargetMl: water,
      onboardingCompleted: true,
      programStartDate: new Date(),
    },
    create: {
      userId: user.id,
      age: data.age,
      sex: data.sex,
      heightCm: data.heightCm,
      startingWeightKg: data.weightKg,
      dailyStepBaseline: data.dailySteps,
      stepGoal: Math.min(data.dailySteps + 500, 12000),
      experience: data.experience,
      goal: data.goal,
      availableDays: toJson(data.availableDays),
      proteinMinG: proteinMin,
      proteinMaxG: proteinMax,
      calorieTarget: data.calorieTarget,
      waterTargetMl: water,
      onboardingCompleted: true,
    },
  });

  await db.bodyMeasurement.create({
    data: {
      userId: user.id,
      date: dayKeyToDate(new Date().toISOString().slice(0, 10)),
      weightKg: data.weightKg,
      notes: "Starting weight recorded during onboarding.",
    },
  });
  await db.dailyActivity.upsert({
    where: { userId_date: { userId: user.id, date: dayKeyToDate(new Date().toISOString().slice(0, 10)) } },
    update: {},
    create: {
      userId: user.id,
      date: dayKeyToDate(new Date().toISOString().slice(0, 10)),
      steps: 0,
      stepGoal: Math.min(data.dailySteps + 500, 12000),
    },
  });

  if (data.equipment.length > 0) {
    const existing = await db.equipment.findMany({ where: { userId: user.id }, select: { name: true } });
    const existingNames = new Set(existing.map((e) => e.name));
    const fresh = data.equipment.filter((e) => !existingNames.has(e.name));
    if (fresh.length) {
      await db.equipment.createMany({
        data: fresh.map((e) => ({
          userId: user.id,
          name: e.name,
          category: e.category,
          confirmed: e.confirmed,
          notes: e.notes || null,
        })),
      });
    }
  }

  const clearance = await db.medicalClearance.findFirst({ where: { userId: user.id } });
  const clearanceData = {
    status: clearanceStatus,
    clinicianName: data.clinicianName || null,
    approvedAt: clearanceStatus !== "pending" ? new Date() : null,
    approvedMovements: toJson(data.approvedMovements),
    loadRestriction: data.loadRestriction ?? "",
    romRestriction: data.romRestriction ?? "",
    rehabGuidance: data.rehabGuidance ?? "",
    confirmedByUser: clearanceStatus !== "pending",
    confirmedAt: clearanceStatus !== "pending" ? new Date() : null,
  };
  if (clearance) {
    await db.medicalClearance.update({ where: { id: clearance.id }, data: clearanceData });
  } else {
    await db.medicalClearance.create({ data: { userId: user.id, ...clearanceData } });
  }

  if (clearanceStatus === "cleared") {
    await db.medicalRestriction.updateMany({
      where: { userId: user.id, restrictionType: "pending_clearance" },
      data: { status: "resolved" },
    });
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
