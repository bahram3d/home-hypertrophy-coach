import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Flame, Info, Utensils } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDaysToKey, dayKey, formatDay, formatDayShort, parseDayKey } from "@/lib/dates";
import { parseList, parseObject } from "@/lib/json";
import { deficitPercent, estimateMaintenance, mifflinStJeor, progressPercent, sumEntries } from "@/lib/nutrition";
import { MEALS } from "@/content/foods";
import { Badge, PageHeader, Progress, SectionHeading, Stat } from "@/components/ui/display";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { TrendChart } from "@/components/charts";
import { AddFoodDialog, CustomFoodDialog, DeleteEntryButton, TargetsDialog, WaterControls, type FoodOption } from "./nutrition-client";

export const metadata: Metadata = { title: "Nutrition" };

type SearchParams = Promise<{ date?: string }>;

export default async function NutritionPage({ searchParams }: { searchParams: SearchParams }) {
  const { user, profile } = await requireProfile();
  const params = await searchParams;
  const today = dayKey();
  const date = params.date && parseDayKey(params.date) ? params.date : today;

  const startDate = new Date(`${addDaysToKey(date, -6)}T00:00:00Z`);
  const endDate = new Date(`${addDaysToKey(date, 1)}T00:00:00Z`);

  const [entries, weekEntries, foods, activity, latestWeight] = await Promise.all([
    db.nutritionEntry.findMany({
      where: { userId: user.id, date: new Date(`${date}T00:00:00Z`) },
      orderBy: { createdAt: "asc" },
    }),
    db.nutritionEntry.findMany({
      where: { userId: user.id, date: { gte: startDate, lt: endDate } },
      orderBy: { date: "asc" },
    }),
    db.foodItem.findMany({
      where: { OR: [{ isGlobal: true }, { createdById: user.id }] },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
    db.dailyActivity.findUnique({
      where: { userId_date: { userId: user.id, date: new Date(`${date}T00:00:00Z`) } },
    }),
    db.bodyMeasurement.findFirst({
      where: { userId: user.id, weightKg: { not: null } },
      orderBy: { date: "desc" },
    }),
  ]);

  const weightKg = latestWeight?.weightKg ?? profile.startingWeightKg;
  const bmr = mifflinStJeor({ sex: profile.sex, age: profile.age, heightCm: profile.heightCm, weightKg });
  const plannedSessions = parseList(profile.availableDays).length || 4;
  const maintenance = estimateMaintenance({
    sex: profile.sex,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg,
    dailySteps: profile.dailyStepBaseline,
    weeklySessions: plannedSessions,
  });
  const deficit = deficitPercent(profile.calorieTarget, maintenance.maintenance);
  const aggressiveDeficit = deficit > 15;

  const totals = sumEntries(entries);
  const water = activity?.waterMl ?? 0;
  const macroKcal = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const macroShare = {
    protein: macroKcal ? Math.round(((totals.protein * 4) / macroKcal) * 100) : 0,
    carbs: macroKcal ? Math.round(((totals.carbs * 4) / macroKcal) * 100) : 0,
    fat: macroKcal ? Math.round(((totals.fat * 9) / macroKcal) * 100) : 0,
  };

  const foodOptions: FoodOption[] = foods.map((food) => ({
    id: food.id,
    name: food.name,
    category: food.category,
    per100g: parseObject(food.per100g, { calories: 0, protein: 0, carbs: 0, fat: 0 }),
    servingGrams: food.servingGrams,
    servingLabel: food.servingLabel,
  }));

  const entriesByMeal = MEALS.map((meal) => ({
    meal,
    entries: entries.filter((entry) => entry.meal === meal),
    calories: entries.filter((entry) => entry.meal === meal).reduce((sum, entry) => sum + entry.calories, 0),
    protein: entries.filter((entry) => entry.meal === meal).reduce((sum, entry) => sum + entry.proteinG, 0),
  }));

  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const key = addDaysToKey(date, index - 6);
    const dayEntries = weekEntries.filter((entry) => entry.date.toISOString().slice(0, 10) === key);
    const dayTotals = sumEntries(dayEntries);
    return {
      key,
      label: formatDayShort(key),
      calories: Math.round(dayTotals.calories),
      protein: Math.round(dayTotals.protein),
    };
  });

  const customFoods = foods.filter((food) => !food.isGlobal);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Fuel"
        title="Nutrition"
        description="Practical food tracking with configurable targets. Protein stays in a moderate evidence-informed range, and the app will flag aggressive deficits rather than encourage them."
        actions={
          <>
            <TargetsDialog
              targets={{
                calorieTarget: profile.calorieTarget,
                proteinMinG: profile.proteinMinG,
                proteinMaxG: profile.proteinMaxG,
                carbTargetG: profile.carbTargetG,
                fatTargetG: profile.fatTargetG,
                waterTargetMl: profile.waterTargetMl,
              }}
              bmr={bmr}
              maintenance={maintenance.maintenance}
            />
            <Button asChild variant="ghost">
              <Link href="/progress">Body measurements</Link>
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-2">
            <Button asChild variant="secondary" size="icon">
              <Link href={`/nutrition?date=${addDaysToKey(date, -1)}`} aria-label="Previous day">
                <ChevronLeft className="size-4" />
              </Link>
            </Button>
            <p className="min-w-[140px] text-center text-sm font-medium text-foreground">
              {date === today ? "Today" : formatDay(date)}
            </p>
            <Button asChild variant="secondary" size="icon">
              <Link href={`/nutrition?date=${addDaysToKey(date, 1)}`} aria-label="Next day" aria-disabled={date >= today}>
                <ChevronRight className="size-4" />
              </Link>
            </Button>
            {date !== today ? (
              <Button asChild variant="ghost" size="sm">
                <Link href="/nutrition">Today</Link>
              </Button>
            ) : null}
          </div>
          <Badge tone={aggressiveDeficit ? "warn" : "neutral"}>
            {deficit > 0 ? `${deficit}% below estimated maintenance` : deficit < 0 ? `${Math.abs(deficit)}% above maintenance` : "At maintenance"}
          </Badge>
        </div>
      </PageHeader>

      {aggressiveDeficit ? (
        <Alert tone="warn" title="Aggressive deficit flagged">
          <AlertDescription>
            Your calorie target is more than 15% below the maintenance estimate. That is not recommended by default,
            especially with a healing arm. Raise the target if you did not intend a steep deficit.
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-line bg-surface p-4">
          <div className="flex items-center justify-between">
            <Stat label="Calories" value={Math.round(totals.calories)} unit="kcal" hint={`Target ${profile.calorieTarget} kcal`} />
            <Flame className="size-4 text-accent" />
          </div>
          <Progress value={totals.calories} max={profile.calorieTarget} label="Calories consumed" className="mt-3" />
          <p className="mt-1.5 text-[11px] text-muted-2">
            {totals.calories <= profile.calorieTarget
              ? `${Math.round(profile.calorieTarget - totals.calories)} kcal remaining`
              : `${Math.round(totals.calories - profile.calorieTarget)} kcal over target`}
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat label="Protein" value={Math.round(totals.protein)} unit="g" hint={`Target ${profile.proteinMinG}-${profile.proteinMaxG} g`} />
          <Progress value={totals.protein} max={profile.proteinMinG} label="Protein consumed" className="mt-3" tone={totals.protein >= profile.proteinMinG ? "good" : "accent"} />
          <p className="mt-1.5 text-[11px] text-muted-2">{progressPercent(totals.protein, profile.proteinMinG)}% of minimum</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat label="Carbohydrates" value={Math.round(totals.carbs)} unit="g" hint={`Target ${profile.carbTargetG} g`} />
          <Progress value={totals.carbs} max={profile.carbTargetG} label="Carbohydrates consumed" className="mt-3" tone="data" />
          <p className="mt-1.5 text-[11px] text-muted-2">{macroShare.carbs}% of logged calories</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat label="Fat" value={Math.round(totals.fat)} unit="g" hint={`Target ${profile.fatTargetG} g`} />
          <Progress value={totals.fat} max={profile.fatTargetG} label="Fat consumed" className="mt-3" tone="warn" />
          <p className="mt-1.5 text-[11px] text-muted-2">{macroShare.fat}% of logged calories</p>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {entriesByMeal.map(({ meal, entries: mealEntries, calories, protein }) => (
            <Card key={meal}>
              <CardHeader className="flex-row items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold capitalize text-foreground-strong">{meal}</h2>
                  <span className="text-[11px] text-muted">
                    {Math.round(calories)} kcal · {Math.round(protein)} g protein
                  </span>
                </div>
                <AddFoodDialog
                  meal={meal}
                  date={date}
                  foods={foodOptions}
                  triggerLabel={mealEntries.length ? "Add" : "Add food"}
                  triggerVariant={mealEntries.length ? "ghost" : "secondary"}
                />
              </CardHeader>
              <CardContent className="pt-2">
                {mealEntries.length === 0 ? (
                  <p className="py-2 text-xs text-muted">Nothing logged for {meal}.</p>
                ) : (
                  <ul className="divide-y divide-line/70">
                    {mealEntries.map((entry) => (
                      <li key={entry.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-foreground">{entry.customName}</p>
                          <p className="text-[11px] text-muted">
                            {entry.quantityGrams ? `${Math.round(entry.quantityGrams)} g · ` : ""}
                            {Math.round(entry.calories)} kcal · P {Math.round(entry.proteinG)} / C {Math.round(entry.carbsG)} / F {Math.round(entry.fatG)}
                            {entry.notes ? ` · ${entry.notes}` : ""}
                          </p>
                        </div>
                        <DeleteEntryButton id={entry.id} label={entry.customName ?? "entry"} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}

          <Card>
            <CardHeader>
              <SectionHeading
                title="Weekly nutrition trend"
                description="Calories and protein for the last seven days, including days with no entries."
              />
            </CardHeader>
            <CardContent className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="label mb-1">Calories</p>
                <TrendChart data={weekDays.map((day) => ({ label: day.label, value: day.calories }))} unit="kcal" name="Calories" height={180} />
              </div>
              <div>
                <p className="label mb-1">Protein</p>
                <TrendChart data={weekDays.map((day) => ({ label: day.label, value: day.protein }))} unit="g" name="Protein" height={180} color="var(--data)" />
              </div>
              <p className="text-[11px] leading-relaxed text-muted-2 lg:col-span-2">
                Zero values are days with no food logged, not days you ate nothing. Logging consistently makes the
                trend meaningful.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <SectionHeading title="Food database" description="Macros per 100 g. Practical options, not a prescriptive meal plan." />
              <CustomFoodDialog />
            </CardHeader>
            <CardContent>
              <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                {foodOptions.map((food) => (
                  <div key={food.id} className="flex items-center justify-between gap-2 border-b border-line/50 py-1.5 text-xs">
                    <span className="truncate text-foreground">
                      {food.name}
                      {!foods.find((item) => item.id === food.id)?.isGlobal ? <span className="ml-1 text-[10px] text-accent">custom</span> : null}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted">
                      {food.per100g.calories} kcal · P {food.per100g.protein}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-muted-2">
                Food data is stored in the local database. An external nutrition API can be added behind the same
                FoodItem interface; the app runs fully offline without one.
                {customFoods.length > 0 ? ` You have ${customFoods.length} custom food${customFoods.length === 1 ? "" : "s"}.` : ""}
              </p>
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <SectionHeading title="Energy estimate" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted">Mifflin-St Jeor BMR</span>
                <span className="numeric text-foreground">{bmr} kcal</span>
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted">Maintenance estimate</span>
                <span className="numeric text-foreground">{maintenance.maintenance} kcal</span>
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted">Your target</span>
                <span className="numeric text-foreground">{profile.calorieTarget} kcal</span>
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted">Protein range</span>
                <span className="numeric text-foreground">{profile.proteinMinG}-{profile.proteinMaxG} g</span>
              </div>
              <p className="border-t border-line pt-2 text-[11px] leading-relaxed text-muted-2">
                Estimate uses your weight, height, age, baseline steps ({profile.dailyStepBaseline.toLocaleString()}) and{" "}
                {plannedSessions} planned sessions. It is not a measurement of your metabolism.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Hydration" />
            </CardHeader>
            <CardContent>
              <WaterControls date={date} currentMl={water} targetMl={profile.waterTargetMl} />
              <Progress value={water} max={profile.waterTargetMl} label="Water consumed" className="mt-3" tone="data" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Macro balance" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {[
                { label: "Protein", grams: totals.protein, share: macroShare.protein, tone: "accent" as const },
                { label: "Carbs", grams: totals.carbs, share: macroShare.carbs, tone: "data" as const },
                { label: "Fat", grams: totals.fat, share: macroShare.fat, tone: "warn" as const },
              ].map((macro) => (
                <div key={macro.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted">{macro.label}</span>
                    <span className="numeric text-foreground">{Math.round(macro.grams)} g · {macro.share}%</span>
                  </div>
                  <Progress value={macro.share} max={100} label={`${macro.label} share of calories`} height={4} tone={macro.tone} />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <Info className="size-3.5 text-muted" />
              <p className="label">Practical plate</p>
            </div>
            <ul className="mt-2 flex flex-col gap-1 text-[11px] leading-relaxed text-muted">
              <li>· 1-2 palm-sized protein portions per meal (eggs, chicken, fish, Greek yogurt, cottage cheese).</li>
              <li>· A fist of vegetables and a cupped hand of rice, oats, potatoes or fruit.</li>
              <li>· A thumb of fats (nuts, olive oil), measured, not guessed.</li>
              <li>· Whey appears in the database as a food only. No supplement claims are made.</li>
            </ul>
            <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-2">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" />
              Nutrition estimates are educational. Seek a dietitian for clinical nutrition advice.
            </p>
          </div>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <Utensils className="size-3.5 text-muted" />
              <p className="label">Logged today</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {entries.length === 0
                ? "No meals logged. Add food from the meal cards: entries are saved immediately and survive refresh."
                : `${entries.length} entr${entries.length === 1 ? "y" : "ies"} · ${Math.round(totals.calories)} kcal · ${Math.round(totals.protein)} g protein.`}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
