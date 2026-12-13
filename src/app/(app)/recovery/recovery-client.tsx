"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Moon, Save, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CheckboxRow, Field, Input, Textarea } from "@/components/ui/form";
import { saveRecoveryEntryAction, updateStepGoalAction } from "@/app/actions/recovery";

export type RecoveryExisting = {
  sleepHours: number | null;
  sleepQuality: number | null;
  soreness: number | null;
  energy: number | null;
  restingHr: number | null;
  restDay: boolean;
  notes: string | null;
} | null;

export function RecoveryForm({ date, existing }: { date: string; existing: RecoveryExisting }) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [restDay, setRestDay] = React.useState(existing?.restDay ?? false);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        const formData = new FormData(event.currentTarget);
        const result = await saveRecoveryEntryAction(formData);
        setSaving(false);
        if (!result.ok) {
          setError(result.error ?? "Could not save the log.");
          return;
        }
        toast.success(result.message ?? "Recovery log saved.");
        router.refresh();
      }}
    >
      <input type="hidden" name="date" value={date} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Sleep duration (hours)" htmlFor="sleep-hours">
          <Input id="sleep-hours" name="sleepHours" type="number" min={0} max={18} step="0.25" defaultValue={existing?.sleepHours ?? ""} placeholder="7.5" />
        </Field>
        <Field label="Sleep quality (1-5)" htmlFor="sleep-quality">
          <Input id="sleep-quality" name="sleepQuality" type="number" min={1} max={5} defaultValue={existing?.sleepQuality ?? ""} placeholder="3" />
        </Field>
        <Field label="Muscle soreness (1 none, 5 severe)" htmlFor="soreness">
          <Input id="soreness" name="soreness" type="number" min={1} max={5} defaultValue={existing?.soreness ?? ""} placeholder="2" />
        </Field>
        <Field label="Energy (1 low, 5 high)" htmlFor="energy">
          <Input id="energy" name="energy" type="number" min={1} max={5} defaultValue={existing?.energy ?? ""} placeholder="3" />
        </Field>
        <Field label="Resting heart rate (optional)" htmlFor="resting-hr">
          <Input id="resting-hr" name="restingHr" type="number" min={30} max={220} defaultValue={existing?.restingHr ?? ""} placeholder="bpm" />
        </Field>
      </div>
      <CheckboxRow
        checked={restDay}
        onChange={setRestDay}
        label="This was a rest day"
        description="Rest days count toward recovery, not toward training completion."
      />
      {restDay ? <input type="hidden" name="restDay" value="true" /> : null}
      <Field label="Notes" htmlFor="recovery-notes">
        <Textarea
          id="recovery-notes"
          name="notes"
          className="min-h-20 text-xs"
          defaultValue={existing?.notes ?? ""}
          placeholder="Sleep interruptions, stress, specific soreness, anything you want correlated with performance."
        />
      </Field>
      {error ? <p className="text-xs text-bad">{error}</p> : null}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted-2">Saved against {date}. Updating the same date overwrites the previous entry.</p>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Save className="size-4" />} Save log
        </Button>
      </div>
    </form>
  );
}

export function StepGoalForm({ currentGoal, baseline, stepsToday }: { currentGoal: number; baseline: number; stepsToday: number }) {
  const router = useRouter();
  const [goal, setGoal] = React.useState(currentGoal);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        const formData = new FormData();
        formData.set("stepGoal", String(goal));
        const result = await updateStepGoalAction(formData);
        setSaving(false);
        if (!result.ok) {
          setError(result.error ?? "Could not update the goal.");
          return;
        }
        toast.success(result.message ?? "Step goal updated.");
        router.refresh();
      }}
    >
      <div className="flex items-end gap-2">
        <Field label="Daily step goal" htmlFor="step-goal" hint={`Baseline ${baseline.toLocaleString()} · increase by 500 max per change.`} className="flex-1">
          <Input
            id="step-goal"
            type="number"
            min={1000}
            max={20000}
            step={100}
            value={goal}
            onChange={(event) => setGoal(Number(event.target.value))}
          />
        </Field>
        <Button type="submit" variant="secondary" disabled={saving || goal === currentGoal}>
          {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <TrendingUp className="size-4" />} Update
        </Button>
      </div>
      <div className="flex gap-1.5">
        <Button type="button" variant="ghost" size="sm" onClick={() => setGoal(Math.max(1000, currentGoal - 500))}>
          −500
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setGoal(Math.min(20000, currentGoal + 500))}>
          +500
        </Button>
        <span className="ml-auto self-center text-[11px] text-muted-2">{stepsToday.toLocaleString()} steps logged today</span>
      </div>
      {error ? <p className="text-xs text-bad">{error}</p> : null}
    </form>
  );
}

export function SleepQualityLegend() {
  return (
    <p className="flex items-center gap-1.5 text-[11px] text-muted-2">
      <Moon className="size-3" /> Quality and soreness are self-reported; the readiness score uses them as signals, not diagnoses.
    </p>
  );
}
