"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Dumbbell, Loader2, Lock, Moon, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { startWorkoutAction } from "@/app/actions/workout";
import { updateWorkoutDayAction } from "@/app/actions/program";
import { cn } from "@/lib/utils";

export type ProgramExerciseView = {
  id: string;
  exerciseId: string;
  name: string;
  slug: string;
  category: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  tempo: string;
  targetRir: number;
  notes: string | null;
  access: string;
  lockedReason: string | null;
};

export type ProgramDayView = {
  id: string;
  week: number;
  dayOfWeek: number;
  weekday: string;
  type: string;
  title: string;
  focus: string;
  notes: string | null;
  completed: boolean;
  inProgress: boolean;
  exercises: ProgramExerciseView[];
};

type ExerciseOption = { id: string; name: string; category: string };

type EditRow = {
  key: string;
  id?: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  targetRir: number;
  tempo: string;
  notes: string;
};

function exerciseName(options: ExerciseOption[], id: string) {
  return options.find((option) => option.id === id)?.name ?? "Exercise";
}

export function WeekView({ days, exercises }: { days: ProgramDayView[]; exercises: ExerciseOption[] }) {
  const router = useRouter();
  const [pendingStart, startTransition] = React.useTransition();
  const [startingId, setStartingId] = React.useState<string | null>(null);

  const [editing, setEditing] = React.useState<ProgramDayView | null>(null);
  const [rows, setRows] = React.useState<EditRow[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function openEditor(day: ProgramDayView) {
    setEditing(day);
    setError(null);
    setRows(
      day.exercises.map((exercise) => ({
        key: exercise.id,
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        sets: exercise.sets,
        repMin: exercise.repMin,
        repMax: exercise.repMax,
        restSeconds: exercise.restSeconds,
        targetRir: exercise.targetRir,
        tempo: exercise.tempo,
        notes: exercise.notes ?? "",
      })),
    );
  }

  function startWorkout(dayId: string) {
    setStartingId(dayId);
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("workoutDayId", dayId);
        const result = await startWorkoutAction(formData);
        if (result && !result.ok) {
          toast.error(result.error ?? "Could not start the workout.");
          setStartingId(null);
        }
      } catch {
        // A redirect is thrown as a special error by Next.js; navigation handles it.
      }
    });
  }

  async function saveDay() {
    if (!editing) return;
    setSaving(true);
    setError(null);
    const result = await updateWorkoutDayAction({
      dayId: editing.id,
      items: rows.map((row) => ({
        id: row.id,
        exerciseId: row.exerciseId,
        sets: row.sets,
        repMin: row.repMin,
        repMax: row.repMax,
        restSeconds: row.restSeconds,
        targetRir: row.targetRir,
        tempo: row.tempo,
        notes: row.notes || undefined,
      })),
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? "Could not save.");
      return;
    }
    toast.success(`${editing.title} updated.`);
    setEditing(null);
    router.refresh();
  }

  const groupedOptions = React.useMemo(() => {
    const map = new Map<string, ExerciseOption[]>();
    for (const option of exercises) {
      const list = map.get(option.category) ?? [];
      list.push(option);
      map.set(option.category, list);
    }
    return Array.from(map.entries());
  }, [exercises]);

  return (
    <div className="flex flex-col gap-3">
      {days.map((day) => {
        const blocked = day.exercises.filter((exercise) => exercise.access === "blocked").length;
        const accessible = day.exercises.length - blocked;
        return (
          <Card key={day.id} className={cn(day.completed && "border-good/25")}>
            <CardContent className="p-0">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-4">
                <div className="flex items-start gap-3">
                  <div className="hidden w-12 shrink-0 flex-col items-center gap-1 rounded-md border border-line bg-elevated py-2 sm:flex">
                    <span className="text-[11px] text-muted-2">{day.weekday.slice(0, 3)}</span>
                    <span className="text-lg font-bold tabular-nums text-foreground-strong">{day.dayOfWeek}</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground-strong">{day.title}</h3>
                      <Badge tone={day.type === "training" ? "outline" : "neutral"}>{day.type}</Badge>
                      {day.completed ? (
                        <Badge tone="good">
                          <CheckCircle2 className="size-2.5" /> Completed
                        </Badge>
                      ) : day.inProgress ? (
                        <Badge tone="accent">In progress</Badge>
                      ) : blocked > 0 ? (
                        <Badge tone="warn">
                          <Lock className="size-2.5" /> {blocked} locked
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{day.focus}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {day.type === "training" ? (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => openEditor(day)}>
                        <Pencil className="size-3.5" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        disabled={(pendingStart && startingId === day.id) || accessible === 0}
                        onClick={() => startWorkout(day.id)}
                      >
                        {pendingStart && startingId === day.id ? (
                          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
                        ) : (
                          <Dumbbell className="size-3.5" />
                        )}
                        {day.completed ? "Repeat" : day.inProgress ? "Resume" : "Start"}
                      </Button>
                    </>
                  ) : day.type === "recovery" ? (
                    <Clock className="size-4 text-muted" />
                  ) : (
                    <Moon className="size-4 text-muted" />
                  )}
                </div>
              </div>

              {day.exercises.length > 0 ? (
                <ul className="divide-y divide-line/70">
                  {day.exercises.map((exercise, index) => (
                    <li key={exercise.id} className="flex items-start gap-3 px-4 py-2.5">
                      <span className="mt-0.5 w-5 shrink-0 text-[11px] tabular-nums text-muted-2">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/exercises/${exercise.slug}`} className="text-sm font-medium text-foreground hover:text-accent">
                            {exercise.name}
                          </Link>
                          {exercise.access === "blocked" ? (
                            <span title={exercise.lockedReason ?? undefined}>
                              <Badge tone="warn">
                                <Lock className="size-2.5" /> Locked
                              </Badge>
                            </span>
                          ) : exercise.access === "restricted" ? (
                            <Badge tone="warn">Restricted</Badge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {exercise.sets} × {exercise.repMin}-{exercise.repMax}, RIR {exercise.targetRir}, {exercise.restSeconds}s rest, tempo {exercise.tempo}
                        </p>
                        {exercise.notes ? <p className="mt-1 text-[11px] leading-relaxed text-muted-2">{exercise.notes}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-4 py-5 text-xs text-muted">{day.notes ?? "No resistance work scheduled."}</div>
              )}

              {day.notes && day.exercises.length > 0 ? (
                <p className="border-t border-line px-4 py-2.5 text-[11px] leading-relaxed text-muted-2">{day.notes}</p>
              ) : null}
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={Boolean(editing)} onOpenChange={(open) => (open ? null : setEditing(null))}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit {editing?.title}</DialogTitle>
            <DialogDescription>
              Changes apply to this specific week only. Logged sessions keep the prescription they were performed with.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {rows.map((row, index) => (
              <div key={row.key} className="rounded-md border border-line bg-elevated p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-muted-2">Movement {index + 1}</p>
                  <Button
                    variant="ghost"
                    size="iconSm"
                    aria-label="Remove movement"
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                    disabled={rows.length <= 1}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <Select
                  aria-label={`Exercise ${index + 1}`}
                  className="mt-1.5 h-10"
                  value={row.exerciseId}
                  onChange={(event) =>
                    setRows((prev) =>
                      prev.map((item, i) => (i === index ? { ...item, exerciseId: event.target.value } : item)),
                    )
                  }
                >
                  {groupedOptions.map(([category, options]) => (
                    <optgroup key={category} label={category}>
                      {options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <Field label="Sets">
                    <Input
                      type="number"
                      min={1}
                      max={10}
                      value={row.sets}
                      className="h-9"
                      onChange={(event) =>
                        setRows((prev) => prev.map((item, i) => (i === index ? { ...item, sets: Number(event.target.value) } : item)))
                      }
                    />
                  </Field>
                  <Field label="Rep min">
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={row.repMin}
                      className="h-9"
                      onChange={(event) =>
                        setRows((prev) => prev.map((item, i) => (i === index ? { ...item, repMin: Number(event.target.value) } : item)))
                      }
                    />
                  </Field>
                  <Field label="Rep max">
                    <Input
                      type="number"
                      min={1}
                      max={120}
                      value={row.repMax}
                      className="h-9"
                      onChange={(event) =>
                        setRows((prev) => prev.map((item, i) => (i === index ? { ...item, repMax: Number(event.target.value) } : item)))
                      }
                    />
                  </Field>
                  <Field label="Rest (s)">
                    <Input
                      type="number"
                      min={15}
                      max={600}
                      step={15}
                      value={row.restSeconds}
                      className="h-9"
                      onChange={(event) =>
                        setRows((prev) => prev.map((item, i) => (i === index ? { ...item, restSeconds: Number(event.target.value) } : item)))
                      }
                    />
                  </Field>
                  <Field label="RIR">
                    <Input
                      type="number"
                      min={0}
                      max={6}
                      value={row.targetRir}
                      className="h-9"
                      onChange={(event) =>
                        setRows((prev) => prev.map((item, i) => (i === index ? { ...item, targetRir: Number(event.target.value) } : item)))
                      }
                    />
                  </Field>
                  <Field label="Tempo">
                    <Input
                      value={row.tempo}
                      className="h-9"
                      onChange={(event) =>
                        setRows((prev) => prev.map((item, i) => (i === index ? { ...item, tempo: event.target.value } : item)))
                      }
                    />
                  </Field>
                </div>
                <Textarea
                  aria-label={`Notes for ${exerciseName(exercises, row.exerciseId)}`}
                  className="mt-2 min-h-14 text-xs"
                  placeholder="Coaching note for this week"
                  value={row.notes}
                  onChange={(event) =>
                    setRows((prev) => prev.map((item, i) => (i === index ? { ...item, notes: event.target.value } : item)))
                  }
                />
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const fallback = exercises[0];
                if (!fallback) return;
                setRows((prev) => [
                  ...prev,
                  {
                    key: `new-${Date.now()}`,
                    exerciseId: fallback.id,
                    sets: 2,
                    repMin: 8,
                    repMax: 12,
                    restSeconds: 90,
                    targetRir: 2,
                    tempo: "2-0-2",
                    notes: "",
                  },
                ]);
              }}
            >
              <Plus className="size-3.5" /> Add movement
            </Button>
            {error ? <p className="text-xs text-bad">{error}</p> : null}
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button variant="ghost" onClick={() => setEditing(null)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={saveDay} disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null} Save week {editing?.week}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
