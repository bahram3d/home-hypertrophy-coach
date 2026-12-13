"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Droplets, Loader2, Plus, Trash2, Utensils } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { deleteNutritionEntryAction, addNutritionEntryAction, createCustomFoodAction, logWaterAction, updateNutritionTargetsAction } from "@/app/actions/nutrition";
import { formatDay } from "@/lib/dates";

export type FoodOption = {
  id: string;
  name: string;
  category: string;
  per100g: { calories: number; protein: number; carbs: number; fat: number };
  servingGrams: number;
  servingLabel: string;
};

export function AddFoodDialog({
  meal,
  date,
  foods,
  triggerLabel = "Add food",
  triggerVariant = "secondary",
  triggerSize = "sm",
}: {
  meal: string;
  date: string;
  foods: FoodOption[];
  triggerLabel?: string;
  triggerVariant?: "primary" | "secondary" | "outline" | "ghost";
  triggerSize?: "sm" | "md" | "lg";
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [mode, setMode] = React.useState<"food" | "manual">("food");
  const [foodId, setFoodId] = React.useState(foods[0]?.id ?? "");
  const [grams, setGrams] = React.useState(foods[0]?.servingGrams ?? 100);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const food = foods.find((item) => item.id === foodId);
  const preview = food
    ? {
        calories: Math.round((food.per100g.calories * grams) / 100),
        protein: Math.round(((food.per100g.protein * grams) / 100) * 10) / 10,
        carbs: Math.round(((food.per100g.carbs * grams) / 100) * 10) / 10,
        fat: Math.round(((food.per100g.fat * grams) / 100) * 10) / 10,
      }
    : null;

  const grouped = React.useMemo(() => {
    const map = new Map<string, FoodOption[]>();
    for (const item of foods) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [foods]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerSize}>
          <Plus className="size-3.5" /> {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="capitalize">Add to {meal}</DialogTitle>
          <DialogDescription>{formatDay(date)} · choose from the food database or enter your own values.</DialogDescription>
        </DialogHeader>
        <div className="mb-3 flex gap-1 rounded-md border border-line bg-elevated p-1">
          <button type="button" onClick={() => setMode("food")} className={`flex-1 rounded px-2 py-1.5 text-xs ${mode === "food" ? "bg-surface text-foreground" : "text-muted"}`}>
            Food database
          </button>
          <button type="button" onClick={() => setMode("manual")} className={`flex-1 rounded px-2 py-1.5 text-xs ${mode === "manual" ? "bg-surface text-foreground" : "text-muted"}`}>
            Manual entry
          </button>
        </div>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const formData = new FormData(event.currentTarget);
            formData.set("date", date);
            formData.set("meal", meal);
            formData.set("mode", mode);
            const result = await addNutritionEntryAction(formData);
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not log the food.");
              return;
            }
            toast.success(result.message ?? "Food logged.");
            setOpen(false);
            router.refresh();
          }}
        >
          {mode === "food" ? (
            <>
              <Field label="Food" htmlFor="food-select">
                <Select id="food-select" name="foodItemId" value={foodId} onChange={(event) => {
                  setFoodId(event.target.value);
                  const next = foods.find((item) => item.id === event.target.value);
                  if (next) setGrams(next.servingGrams);
                }}>
                  {grouped.map(([category, options]) => (
                    <optgroup key={category} label={category[0].toUpperCase() + category.slice(1)}>
                      {options.map((option) => (
                        <option key={option.id} value={option.id}>{option.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </Field>
              <Field label="Quantity (g)" htmlFor="food-grams" hint={food ? `Default serving: ${food.servingLabel} (${food.servingGrams} g)` : undefined}>
                <Input id="food-grams" name="quantityGrams" type="number" min={1} max={5000} value={grams} onChange={(event) => setGrams(Number(event.target.value))} required />
              </Field>
              {preview ? (
                <div className="grid grid-cols-4 gap-2 rounded-md border border-line bg-elevated p-2.5 text-center">
                  {[
                    ["kcal", preview.calories],
                    ["protein", `${preview.protein} g`],
                    ["carbs", `${preview.carbs} g`],
                    ["fat", `${preview.fat} g`],
                  ].map(([label, value]) => (
                    <div key={String(label)}>
                      <p className="text-[11px] text-muted-2">{label}</p>
                      <p className="numeric mt-0.5 text-xs font-semibold text-foreground">{value}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <>
              <Field label="Food name" htmlFor="manual-name">
                <Input id="manual-name" name="customName" required placeholder="e.g. Homemade chicken soup" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Calories" htmlFor="manual-calories">
                  <Input id="manual-calories" name="calories" type="number" min={0} placeholder="kcal" />
                </Field>
                <Field label="Quantity (g)" htmlFor="manual-grams">
                  <Input id="manual-grams" name="quantityGrams" type="number" min={0} defaultValue={100} />
                </Field>
                <Field label="Protein (g)" htmlFor="manual-protein">
                  <Input id="manual-protein" name="proteinG" type="number" min={0} step="0.1" />
                </Field>
                <Field label="Carbs (g)" htmlFor="manual-carbs">
                  <Input id="manual-carbs" name="carbsG" type="number" min={0} step="0.1" />
                </Field>
                <Field label="Fat (g)" htmlFor="manual-fat">
                  <Input id="manual-fat" name="fatG" type="number" min={0} step="0.1" />
                </Field>
              </div>
            </>
          )}
          <Field label="Notes" htmlFor="food-notes">
            <Textarea id="food-notes" name="notes" className="min-h-14 text-xs" placeholder="Optional: cooking method, brand, context." />
          </Field>
          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Utensils className="size-4" />} Log food
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteEntryButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  return (
    <Button
      variant="ghost"
      size="iconSm"
      aria-label={`Delete ${label}`}
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const result = await deleteNutritionEntryAction(id);
        setPending(false);
        if (!result.ok) toast.error(result.error ?? "Could not delete.");
        else router.refresh();
      }}
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
    </Button>
  );
}

export function TargetsDialog({
  targets,
  bmr,
  maintenance,
}: {
  targets: { calorieTarget: number; proteinMinG: number; proteinMaxG: number; carbTargetG: number; fatTargetG: number; waterTargetMl: number };
  bmr: number;
  maintenance: number;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [calories, setCalories] = React.useState(targets.calorieTarget);

  const deficit = maintenance > 0 ? Math.round(((maintenance - calories) / maintenance) * 100) : 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Utensils className="size-4" /> Nutrition targets
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nutrition targets</DialogTitle>
          <DialogDescription>
            Estimated BMR {bmr} kcal · maintenance around {maintenance} kcal from your weight, steps and planned sessions.
            This is an estimate, not a prescription.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const result = await updateNutritionTargetsAction(new FormData(event.currentTarget));
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not save targets.");
              return;
            }
            toast.success("Targets updated.");
            setOpen(false);
            router.refresh();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calories" htmlFor="target-calories">
              <Input id="target-calories" name="calorieTarget" type="number" min={1200} max={6000} step={50} defaultValue={targets.calorieTarget} onChange={(event) => setCalories(Number(event.target.value))} required />
            </Field>
            <Field label="Water (ml)" htmlFor="target-water">
              <Input id="target-water" name="waterTargetMl" type="number" min={500} max={8000} step={100} defaultValue={targets.waterTargetMl} required />
            </Field>
            <Field label="Protein min (g)" htmlFor="target-protein-min">
              <Input id="target-protein-min" name="proteinMinG" type="number" min={60} max={400} defaultValue={targets.proteinMinG} required />
            </Field>
            <Field label="Protein max (g)" htmlFor="target-protein-max">
              <Input id="target-protein-max" name="proteinMaxG" type="number" min={60} max={400} defaultValue={targets.proteinMaxG} required />
            </Field>
            <Field label="Carbs (g)" htmlFor="target-carbs">
              <Input id="target-carbs" name="carbTargetG" type="number" min={0} max={900} defaultValue={targets.carbTargetG} required />
            </Field>
            <Field label="Fat (g)" htmlFor="target-fat">
              <Input id="target-fat" name="fatTargetG" type="number" min={20} max={300} defaultValue={targets.fatTargetG} required />
            </Field>
          </div>
          <div className={`rounded-md border p-3 text-xs leading-relaxed ${deficit > 15 ? "border-warn/40 bg-warn/10 text-warn" : "border-line bg-elevated text-muted"}`}>
            {deficit > 15
              ? `This target is roughly ${deficit}% below your estimated maintenance. The app does not recommend aggressive deficits, especially while recovering from surgery.`
              : deficit > 0
                ? `This target is roughly ${deficit}% below estimated maintenance, a conservative deficit.`
                : deficit < 0
                  ? `This target is roughly ${Math.abs(deficit)}% above estimated maintenance, consistent with a slow surplus.`
                  : "This target is close to your estimated maintenance."}
          </div>
          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : null} Save targets</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CustomFoodDialog() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Plus className="size-3.5" /> Custom food
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a custom food</DialogTitle>
          <DialogDescription>Values are per 100 g. Stored privately for your account.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const result = await createCustomFoodAction(new FormData(event.currentTarget));
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not add the food.");
              return;
            }
            toast.success(result.message ?? "Food added.");
            setOpen(false);
            router.refresh();
          }}
        >
          <Field label="Name" htmlFor="cf-name">
            <Input id="cf-name" name="name" required placeholder="e.g. Family curry" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category" htmlFor="cf-category">
              <Select id="cf-category" name="category" defaultValue="other">
                {["protein", "carbohydrate", "vegetable", "fruit", "dairy", "fat", "legume", "supplement", "other"].map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </Select>
            </Field>
            <Field label="Serving (g)" htmlFor="cf-serving">
              <Input id="cf-serving" name="servingGrams" type="number" min={1} max={2000} defaultValue={100} required />
            </Field>
            <Field label="Calories / 100 g" htmlFor="cf-cal">
              <Input id="cf-cal" name="calories" type="number" min={0} max={1000} required />
            </Field>
            <Field label="Protein / 100 g" htmlFor="cf-protein">
              <Input id="cf-protein" name="protein" type="number" min={0} max={100} step="0.1" required />
            </Field>
            <Field label="Carbs / 100 g" htmlFor="cf-carbs">
              <Input id="cf-carbs" name="carbs" type="number" min={0} max={100} step="0.1" required />
            </Field>
            <Field label="Fat / 100 g" htmlFor="cf-fat">
              <Input id="cf-fat" name="fat" type="number" min={0} max={100} step="0.1" required />
            </Field>
          </div>
          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : null} Add food</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WaterControls({ date, currentMl, targetMl }: { date: string; currentMl: number; targetMl: number }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function add(amount: number) {
    setPending(true);
    const formData = new FormData();
    formData.set("date", date);
    formData.set("amountMl", String(amount));
    const result = await logWaterAction(formData);
    setPending(false);
    if (!result.ok) toast.error(result.error ?? "Could not update water.");
    else router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <Droplets className="size-3.5" /> Water
        </span>
        <span className="numeric text-xs text-foreground">{currentMl} / {targetMl} ml</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[250, 500, 750].map((amount) => (
          <Button key={amount} variant="secondary" size="sm" onClick={() => add(amount)} disabled={pending}>
            +{amount} ml
          </Button>
        ))}
        <Button variant="ghost" size="sm" onClick={() => add(-250)} disabled={pending || currentMl <= 0}>
          −250 ml
        </Button>
      </div>
    </div>
  );
}
