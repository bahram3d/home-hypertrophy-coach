/**
 * Nutrition maths. Estimates only — no medical claims, no automatic deficits,
 * and no supplement recommendations.
 */

export type NutritionProfile = {
  sex: string;
  age: number;
  heightCm: number;
  weightKg: number;
  dailySteps: number;
  weeklySessions: number;
};

export function mifflinStJeor(profile: Pick<NutritionProfile, "sex" | "age" | "heightCm" | "weightKg">) {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age;
  return Math.round(profile.sex === "female" ? base - 161 : base + 5);
}

/**
 * Maintenance estimate using a modest activity factor driven by step count and
 * planned resistance sessions. Deliberately simple and shown transparently.
 */
export function estimateMaintenance(profile: NutritionProfile) {
  const bmr = mifflinStJeor(profile);
  const stepFactor = Math.min(0.18, Math.max(0, (profile.dailySteps - 2000) / 10000) * 0.18);
  const trainingFactor = Math.min(0.12, profile.weeklySessions * 0.03);
  const factor = 1.3 + stepFactor + trainingFactor;
  return {
    bmr,
    factor,
    maintenance: Math.round(bmr * factor),
  };
}

export function defaultMacros(weightKg: number, calories: number, proteinMinG: number, proteinMaxG: number) {
  const protein = Math.round((proteinMinG + proteinMaxG) / 2);
  const fat = Math.round(weightKg * 0.9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}

export function macroCalories(proteinG: number, carbsG: number, fatG: number) {
  return Math.round(proteinG * 4 + carbsG * 4 + fatG * 9);
}

export function deficitPercent(calories: number, maintenance: number) {
  if (maintenance <= 0) return 0;
  return Math.round(((maintenance - calories) / maintenance) * 100);
}

export type NutritionTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
};

export function sumEntries(
  entries: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    waterMl?: number | null;
  }[],
): NutritionTotals {
  return entries.reduce<NutritionTotals>(
    (acc, e) => ({
      calories: acc.calories + e.calories,
      protein: acc.protein + e.proteinG,
      carbs: acc.carbs + e.carbsG,
      fat: acc.fat + e.fatG,
      waterMl: acc.waterMl + (e.waterMl ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, waterMl: 0 },
  );
}

export function scaleFood(
  per100g: { calories: number; protein: number; carbs: number; fat: number },
  grams: number,
) {
  const factor = grams / 100;
  return {
    calories: Math.round(per100g.calories * factor * 10) / 10,
    proteinG: Math.round(per100g.protein * factor * 10) / 10,
    carbsG: Math.round(per100g.carbs * factor * 10) / 10,
    fatG: Math.round(per100g.fat * factor * 10) / 10,
  };
}

export function proteinTargetRange(weightKg: number) {
  // 1.6–2.0 g/kg: a broad evidence-informed range for resistance trainees.
  return { min: Math.round(weightKg * 1.6), max: Math.round(weightKg * 2.0) };
}

export function waterTargetMl(weightKg: number) {
  return Math.round(weightKg * 35);
}

export function progressPercent(value: number, target: number) {
  if (!target || target <= 0) return 0;
  return Math.min(150, Math.round((value / target) * 100));
}
