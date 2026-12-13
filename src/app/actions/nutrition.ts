"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { MEALS } from "@/content/foods";
import { parseObject } from "@/lib/json";
import { dayKeyToDate, parseDayKey } from "@/lib/dates";
import { scaleFood } from "@/lib/nutrition";

export type NutritionActionState = { ok: boolean; error?: string; message?: string };

const amount = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
  z.number().min(0).max(20000).nullable(),
);

const entrySchema = z.object({
  date: z.string().refine((value) => Boolean(parseDayKey(value)), "Invalid date"),
  meal: z.enum(MEALS),
  mode: z.enum(["food", "manual"]),
  foodItemId: z.string().optional(),
  quantityGrams: amount,
  customName: z.string().trim().max(120).optional(),
  calories: amount,
  proteinG: amount,
  carbsG: amount,
  fatG: amount,
  notes: z.string().trim().max(500).optional(),
});

export async function addNutritionEntryAction(formData: FormData): Promise<NutritionActionState> {
  const user = await requireActionUser();
  const parsed = entrySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the food entry." };
  }
  const data = parsed.data;
  const date = dayKeyToDate(data.date);

  if (data.mode === "food") {
    if (!data.foodItemId) return { ok: false, error: "Choose a food from the database." };
    const grams = data.quantityGrams ?? 0;
    if (grams <= 0 || grams > 5000) return { ok: false, error: "Enter a quantity between 1 and 5000 g." };
    const food = await db.foodItem.findFirst({
      where: { id: data.foodItemId, OR: [{ isGlobal: true }, { createdById: user.id }] },
    });
    if (!food) return { ok: false, error: "That food is no longer available." };
    const macros = scaleFood(
      parseObject(food.per100g, { calories: 0, protein: 0, carbs: 0, fat: 0 }),
      grams,
    );
    await db.nutritionEntry.create({
      data: {
        userId: user.id,
        date,
        meal: data.meal,
        foodItemId: food.id,
        customName: food.name,
        quantityGrams: grams,
        calories: macros.calories,
        proteinG: macros.proteinG,
        carbsG: macros.carbsG,
        fatG: macros.fatG,
        notes: data.notes || null,
      },
    });
  } else {
    if (!data.customName) return { ok: false, error: "Name the food you are logging." };
    if ((data.calories ?? 0) <= 0 && (data.proteinG ?? 0) <= 0 && (data.carbsG ?? 0) <= 0 && (data.fatG ?? 0) <= 0) {
      return { ok: false, error: "Enter at least one macro or calorie value." };
    }
    await db.nutritionEntry.create({
      data: {
        userId: user.id,
        date,
        meal: data.meal,
        customName: data.customName,
        quantityGrams: data.quantityGrams ?? 0,
        calories: data.calories ?? 0,
        proteinG: data.proteinG ?? 0,
        carbsG: data.carbsG ?? 0,
        fatG: data.fatG ?? 0,
        notes: data.notes || null,
      },
    });
  }

  revalidatePath("/nutrition");
  revalidatePath("/");
  return { ok: true, message: "Food logged." };
}

export async function deleteNutritionEntryAction(id: string): Promise<NutritionActionState> {
  const user = await requireActionUser();
  const entry = await db.nutritionEntry.findUnique({ where: { id } });
  if (!entry || entry.userId !== user.id) return { ok: false, error: "Entry not found." };
  await db.nutritionEntry.delete({ where: { id } });
  revalidatePath("/nutrition");
  revalidatePath("/");
  return { ok: true };
}

const foodSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(40),
  calories: z.coerce.number().min(0).max(1000),
  protein: z.coerce.number().min(0).max(100),
  carbs: z.coerce.number().min(0).max(100),
  fat: z.coerce.number().min(0).max(100),
  servingGrams: z.coerce.number().min(1).max(2000),
  servingLabel: z.string().trim().max(60).optional(),
});

export async function createCustomFoodAction(formData: FormData): Promise<NutritionActionState> {
  const user = await requireActionUser();
  const parsed = foodSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the food values." };
  const data = parsed.data;
  await db.foodItem.create({
    data: {
      name: data.name,
      category: data.category,
      per100g: JSON.stringify({
        calories: data.calories,
        protein: data.protein,
        carbs: data.carbs,
        fat: data.fat,
      }),
      servingGrams: data.servingGrams,
      servingLabel: data.servingLabel || `${data.servingGrams} g`,
      isGlobal: false,
      createdById: user.id,
    },
  });
  revalidatePath("/nutrition");
  return { ok: true, message: "Custom food added to your database." };
}

const targetsSchema = z.object({
  calorieTarget: z.coerce.number().int().min(1200).max(6000),
  proteinMinG: z.coerce.number().int().min(60).max(400),
  proteinMaxG: z.coerce.number().int().min(60).max(400),
  carbTargetG: z.coerce.number().int().min(0).max(900),
  fatTargetG: z.coerce.number().int().min(20).max(300),
  waterTargetMl: z.coerce.number().int().min(500).max(8000),
});

export async function updateNutritionTargetsAction(formData: FormData): Promise<NutritionActionState> {
  const user = await requireActionUser();
  const parsed = targetsSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the targets." };
  if (parsed.data.proteinMinG > parsed.data.proteinMaxG) {
    return { ok: false, error: "Protein minimum cannot exceed the maximum." };
  }
  await db.userProfile.update({ where: { userId: user.id }, data: parsed.data });
  revalidatePath("/nutrition");
  revalidatePath("/");
  return { ok: true, message: "Targets updated." };
}

export async function logWaterAction(formData: FormData): Promise<NutritionActionState> {
  const user = await requireActionUser();
  const dateValue = String(formData.get("date") ?? "");
  const delta = Number(formData.get("amountMl") ?? 0);
  if (!parseDayKey(dateValue)) return { ok: false, error: "Invalid date." };
  if (!Number.isFinite(delta) || Math.abs(delta) > 3000) return { ok: false, error: "Enter a realistic water amount." };
  const date = dayKeyToDate(dateValue);
  const existing = await db.dailyActivity.findUnique({ where: { userId_date: { userId: user.id, date } } });
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  const next = Math.max(0, Math.min(15000, (existing?.waterMl ?? 0) + delta));
  await db.dailyActivity.upsert({
    where: { userId_date: { userId: user.id, date } },
    update: { waterMl: next },
    create: {
      userId: user.id,
      date,
      waterMl: next,
      stepGoal: profile?.stepGoal ?? 3500,
    },
  });
  revalidatePath("/nutrition");
  revalidatePath("/recovery");
  revalidatePath("/");
  return { ok: true, message: "Water updated." };
}
