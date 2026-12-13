"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  CircleAlert,
  Clock,
  Loader2,
  Lock,
  Pause,
  Play,
  Plus,
  Repeat2,
  Save,
  SkipForward,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge, EmptyState, Progress, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  addSetAction,
  discardSessionAction,
  finishWorkoutAction,
  logSetAction,
  setSessionStatusAction,
  skipExerciseAction,
  substituteExerciseAction,
  updateExerciseNoteAction,
} from "@/app/actions/workout";
import { displayWeight, toKg, weightUnit, type UnitSystem } from "@/lib/units";
import { cn } from "@/lib/utils";

export type LoggerSet = {
  id: string;
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  painScore: number | null;
  notes: string | null;
  completed: boolean;
  tempo: string | null;
};

export type LoggerSubstitute = {
  id: string;
  name: string;
  slug: string;
  access: string;
};

export type LoggerItem = {
  id: string;
  exerciseId: string;
  name: string;
  slug: string;
  category: string;
  notes: string | null;
  skipped: boolean;
  access: string;
  reasons: string[];
  maxLoadKg: number | null;
  avoidFailure: boolean;
  prescription: {
    sets: number;
    repMin: number;
    repMax: number;
    restSeconds: number;
    targetRir: number;
    tempo: string;
    notes: string | null;
  } | null;
  previous: { date: string; summary: string } | null;
  sets: LoggerSet[];
  substitutes: LoggerSubstitute[];
};

const PAIN_LABELS = ["No pain", "Mild discomfort", "Moderate pain", "Sharp pain"];

export function SessionLogger({
  sessionId,
  title,
  subtitle,
  status,
  items: initialItems,
  unit,
  startedAt,
  painReported,
}: {
  sessionId: string;
  title: string;
  subtitle: string;
  status: string;
  items: LoggerItem[];
  unit: UnitSystem;
  startedAt: string;
  painReported: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [pendingSet, setPendingSet] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [restEndsAt, setRestEndsAt] = React.useState<number | null>(null);
  const [restRemaining, setRestRemaining] = React.useState(0);
  const [restDuration, setRestDuration] = React.useState(90);
  const [restRunning, setRestRunning] = React.useState(false);
  const [finishOpen, setFinishOpen] = React.useState(false);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const [substituting, setSubstituting] = React.useState<LoggerItem | null>(null);
  const [painFlag, setPainFlag] = React.useState(painReported);
  const [expandedNotes, setExpandedNotes] = React.useState<Record<string, boolean>>({});

  const totalSets = items.reduce((sum, item) => sum + item.sets.length, 0);
  const completedSets = items.reduce((sum, item) => sum + item.sets.filter((s) => s.completed).length, 0);
  const accessibleItems = items.filter((item) => item.access !== "blocked");

  // Field edits autosave on a short debounce instead of on blur: blur fires when
  // the user taps "Log", and the resulting re-render used to swallow that tap.
  const saveTimers = React.useRef(new Map<string, number>());
  const stagedSets = React.useRef(new Map<string, { item: LoggerItem; set: LoggerSet }>());

  React.useEffect(() => {
    const timers = saveTimers.current;
    return () => {
      for (const timer of timers.values()) window.clearTimeout(timer);
    };
  }, []);

  // Rest timer — persisted locally so a refresh does not silently lose it.
  React.useEffect(() => {
    const raw = window.localStorage.getItem(`hhc-rest-${sessionId}`);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > Date.now()) {
        setRestEndsAt(parsed);
        setRestRunning(true);
      }
    }
  }, [sessionId]);

  React.useEffect(() => {
    if (!restEndsAt) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000));
      setRestRemaining(remaining);
      if (remaining === 0) {
        setRestRunning(false);
        setRestEndsAt(null);
        window.localStorage.removeItem(`hhc-rest-${sessionId}`);
        if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(120);
        toast.success("Rest complete. Start the next set when ready.");
      }
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [restEndsAt, sessionId]);

  function startRest(seconds: number) {
    const end = Date.now() + seconds * 1000;
    setRestDuration(seconds);
    setRestEndsAt(end);
    setRestRunning(true);
    window.localStorage.setItem(`hhc-rest-${sessionId}`, String(end));
  }

  function adjustRest(delta: number) {
    if (!restEndsAt) return;
    const next = Math.max(Date.now() + 1000, restEndsAt + delta * 1000);
    setRestEndsAt(next);
    window.localStorage.setItem(`hhc-rest-${sessionId}`, String(next));
    setRestRunning(true);
  }

  function toggleRest() {
    if (!restEndsAt) return;
    if (restRunning) {
      setRestRemaining(Math.max(1, Math.ceil((restEndsAt - Date.now()) / 1000)));
      setRestRunning(false);
      setRestEndsAt(null);
      window.localStorage.removeItem(`hhc-rest-${sessionId}`);
    } else {
      startRest(restRemaining > 0 ? restRemaining : 60);
    }
  }

  function stageSet(item: LoggerItem, setId: string, patch: Partial<LoggerSet>) {
    const current = stagedSets.current.get(setId)?.set ?? item.sets.find((s) => s.id === setId);
    if (!current) return;
    stagedSets.current.set(setId, { item, set: { ...current, ...patch } });
    const existing = saveTimers.current.get(setId);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      saveTimers.current.delete(setId);
      const staged = stagedSets.current.get(setId);
      if (!staged) return;
      stagedSets.current.delete(setId);
      void persistSet(staged.item, staged.set, staged.set.completed);
    }, 600);
    saveTimers.current.set(setId, timer);
  }

  function takeStaged(setId: string) {
    const timer = saveTimers.current.get(setId);
    if (timer) {
      window.clearTimeout(timer);
      saveTimers.current.delete(setId);
    }
    const staged = stagedSets.current.get(setId) ?? null;
    stagedSets.current.delete(setId);
    return staged;
  }

  function updateSet(itemId: string, setId: string, patch: Partial<LoggerSet>) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, sets: item.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)) }
          : item,
      ),
    );
  }

  async function persistSet(item: LoggerItem, set: LoggerSet, completed: boolean) {
    stagedSets.current.delete(set.id);
    const weightKg = toKg(set.weightKg, unit);
    const reps = set.reps != null && Number.isFinite(set.reps) ? set.reps : null;
    if (completed && !reps) {
      toast.error("Enter the reps performed before marking the set complete.");
      return false;
    }
    if (item.maxLoadKg != null && weightKg != null && weightKg > item.maxLoadKg) {
      toast.error(`Your recorded restriction caps this movement at ${item.maxLoadKg} kg.`);
      return false;
    }
    setPendingSet(set.id);
    const result = await logSetAction({
      setId: set.id,
      weightKg,
      reps,
      rir: set.rir,
      painScore: set.painScore,
      notes: set.notes,
      completed,
    });
    setPendingSet(null);
    if (!result.ok) {
      toast.error(result.error ?? "Could not save the set.");
      return false;
    }
    updateSet(item.id, set.id, { completed });
    if (completed) {
      if ((set.painScore ?? 0) > 0) {
        setPainFlag(true);
        toast.warning("Pain noted. Stop if symptoms worsen and review the movement.");
      } else {
        toast.success(`Set ${set.setNumber} logged.`);
      }
      startRest(item.prescription?.restSeconds ?? 90);
    }
    return true;
  }

  async function togglePause() {
    setBusy(true);
    const next = status === "paused" ? "active" : "paused";
    const result = await setSessionStatusAction(sessionId, next);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error ?? "Could not update the session.");
      return;
    }
    if (next === "paused" && restEndsAt) {
      setRestRunning(false);
      setRestEndsAt(null);
      window.localStorage.removeItem(`hhc-rest-${sessionId}`);
    }
    router.refresh();
  }

  function formatRest(seconds: number) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  const unitLabel = weightUnit(unit);

  return (
    <div className="flex flex-col gap-5 pb-24">
      <header className="flex flex-col gap-4 border-b border-line pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="label text-accent">{subtitle}</p>
            <h1 className="mt-1.5 text-3xl font-bold sm:text-[2.4rem]">{title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
              <Badge tone={status === "paused" ? "warn" : "accent"}>{status}</Badge>
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" /> Started {startedAt}
              </span>
              <span>· {completedSets}/{totalSets} sets logged</span>
              {painFlag ? (
                <Badge tone="bad">
                  <CircleAlert className="size-2.5" /> Pain reported
                </Badge>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={togglePause} disabled={busy}>
              {status === "paused" ? <Play className="size-4" /> : <Pause className="size-4" />}
              {status === "paused" ? "Resume" : "Pause"}
            </Button>
            <Button onClick={() => setFinishOpen(true)}>
              <Check className="size-4" /> Finish workout
            </Button>
            <Button variant="ghost" size="icon" aria-label="Discard session" onClick={() => setDiscardOpen(true)}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Progress value={completedSets} max={Math.max(1, totalSets)} label="Session set completion" className="flex-1" />
          <span className="numeric text-xs text-muted">{Math.round((completedSets / Math.max(1, totalSets)) * 100)}%</span>
        </div>
        {status === "paused" ? (
          <Alert tone="warn" title="Session paused">
            <AlertDescription>Timer and logging are still available, but the session stays paused until you resume.</AlertDescription>
          </Alert>
        ) : null}
      </header>

      {accessibleItems.length === 0 ? (
        <Alert tone="medical" title="Every exercise in this session is medically locked">
          <AlertDescription>
            Record your clinician&apos;s approved movements and limits in Medical &amp; Safety. Pain-free movement does
            not unblock a session.
          </AlertDescription>
          <Button asChild variant="secondary" size="sm" className="mt-2">
            <Link href="/medical">Open Medical &amp; Safety</Link>
          </Button>
        </Alert>
      ) : null}

      {items.length > 1 ? (
        <nav aria-label="Exercises in this session" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 lg:mx-0 lg:px-0">
          {items.map((item, index) => (
            <a
              key={item.id}
              href={`#exercise-${item.id}`}
              className="flex min-h-10 shrink-0 items-center gap-1.5 border border-line bg-elevated px-3 text-xs text-foreground transition-colors hover:border-accent"
            >
              <span className="data-figure text-[11px] text-muted-2">{String(index + 1).padStart(2, "0")}</span>
              <span className="max-w-[10rem] truncate">{item.name}</span>
            </a>
          ))}
        </nav>
      ) : null}

      <div className="flex flex-col gap-4">
        {items.map((item, index) => {
          const itemCompleted = item.sets.filter((s) => s.completed).length;
          const locked = item.access === "blocked";
          const notesOpen = expandedNotes[item.id] ?? false;
          return (
            <Card
              key={item.id}
              id={`exercise-${item.id}`}
              className={cn("scroll-mt-24", locked && "border-warn/35 bg-surface/60", item.skipped && "opacity-60")}
            >
              <CardHeader className="border-b border-line pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] tabular-nums text-muted-2">{String(index + 1).padStart(2, "0")}</span>
                      <Link href={`/exercises/${item.slug}`} className="text-base font-semibold text-foreground-strong hover:text-accent">
                        {item.name}
                      </Link>
                      {locked ? (
                        <Badge tone="warn">
                          <Lock className="size-2.5" /> Locked
                        </Badge>
                      ) : item.access === "restricted" ? (
                        <Badge tone="warn">Restricted</Badge>
                      ) : null}
                      {itemCompleted === item.sets.length && item.sets.length > 0 ? <Badge tone="good">All sets logged</Badge> : null}
                      {item.skipped ? <Badge tone="neutral">Skipped</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {item.prescription
                        ? `${item.prescription.sets} × ${item.prescription.repMin}–${item.prescription.repMax} · target RIR ${item.prescription.targetRir} · rest ${item.prescription.restSeconds}s`
                        : "No prescription — log what you performed."}
                      {item.prescription?.tempo ? ` · tempo ${item.prescription.tempo}` : ""}
                    </p>
                    {item.previous ? (
                      <p className="mt-1 text-[11px] text-muted-2">
                        Previous ({item.previous.date}): <span className="text-foreground">{item.previous.summary}</span>
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted-2">No previous performance recorded.</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.substitutes.length > 0 && !locked ? (
                      <Button variant="ghost" size="sm" onClick={() => setSubstituting(item)}>
                        <Repeat2 className="size-3.5" /> Substitute
                      </Button>
                    ) : null}
                    {!locked ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          const result = await skipExerciseAction(item.id, !item.skipped);
                          if (!result.ok) toast.error(result.error ?? "Could not update.");
                          else {
                            setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, skipped: !row.skipped } : row)));
                          }
                        }}
                      >
                        <SkipForward className="size-3.5" /> {item.skipped ? "Unskip" : "Skip"}
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setExpandedNotes((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                      aria-expanded={notesOpen}
                    >
                      <ChevronDown
                        className={cn("size-3.5 transition-transform motion-reduce:transition-none", notesOpen && "rotate-180")}
                      />{" "}Notes
                    </Button>
                  </div>
                </div>

                {locked ? (
                  <Alert tone="warn" className="mt-2">
                    <AlertDescription>{item.reasons[0] ?? "Blocked by a medical restriction."}</AlertDescription>
                  </Alert>
                ) : null}
                {!locked && item.avoidFailure ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-warn">
                    A restriction is active: stop 2+ reps short of failure. Forced reps, drop sets and negatives are disabled.
                  </p>
                ) : null}
              </CardHeader>
              <CardContent className="pt-3">
                {!locked ? (
                  <>
                    <div className="grid grid-cols-[28px_1fr_1fr_58px_74px_44px] items-center gap-1.5 pb-1.5 text-[11px] text-muted-2 sm:grid-cols-[34px_1fr_1fr_64px_90px_52px_44px]">
                      <span>Set</span>
                      <span>Weight ({unitLabel})</span>
                      <span>Reps</span>
                      <span>RIR</span>
                      <span className="hidden sm:block">Pain</span>
                      <span className="hidden sm:block">Done</span>
                      <span className="sr-only sm:hidden">Done</span>
                    </div>
                    <ul className="flex flex-col gap-1.5">
                      {item.sets.map((set) => (
                        <li
                          key={set.id}
                          className={cn(
                            "grid grid-cols-[28px_1fr_1fr_58px_74px_44px] items-center gap-1.5 rounded-md border p-1.5 sm:grid-cols-[34px_1fr_1fr_64px_90px_52px_52px_44px]",
                            set.completed ? "border-good/30 bg-good/5" : "border-line bg-elevated",
                          )}
                        >
                          <span className="pl-1 text-xs tabular-nums text-muted">{set.setNumber}</span>
                          <Input
                            aria-label={`Set ${set.setNumber} weight in ${unitLabel}`}
                            inputMode="decimal"
                            type="number"
                            step="0.5"
                            min={0}
                            className="h-10"
                            placeholder="BW"
                            value={set.weightKg == null ? "" : (displayWeight(set.weightKg, unit) ?? "")}
                            onChange={(event) => {
                              const weightKg = event.target.value === "" ? null : toKg(event.target.value, unit);
                              updateSet(item.id, set.id, { weightKg });
                              stageSet(item, set.id, { weightKg });
                            }}
                            disabled={item.skipped}
                          />
                          <Input
                            aria-label={`Set ${set.setNumber} reps`}
                            inputMode="numeric"
                            type="number"
                            min={0}
                            max={500}
                            className="h-10"
                            placeholder={item.prescription ? `${item.prescription.repMin}–${item.prescription.repMax}` : "reps"}
                            value={set.reps ?? ""}
                            onChange={(event) => {
                              const reps = event.target.value === "" ? null : Number(event.target.value);
                              updateSet(item.id, set.id, { reps });
                              stageSet(item, set.id, { reps });
                            }}
                            disabled={item.skipped}
                          />
                          <Input
                            aria-label={`Set ${set.setNumber} reps in reserve`}
                            inputMode="numeric"
                            type="number"
                            min={0}
                            max={10}
                            className="h-10"
                            value={set.rir ?? ""}
                            onChange={(event) => {
                              const rir = event.target.value === "" ? null : Number(event.target.value);
                              updateSet(item.id, set.id, { rir });
                              stageSet(item, set.id, { rir });
                            }}
                            disabled={item.skipped}
                          />
                          <button
                            type="button"
                            aria-label={`Pain score for set ${set.setNumber}: ${PAIN_LABELS[set.painScore ?? 0]}`}
                            title="Tap to cycle pain score (none → mild → moderate → sharp)"
                            onClick={() => {
                              const next = ((set.painScore ?? 0) + 1) % 4;
                              const staged = takeStaged(set.id);
                              updateSet(item.id, set.id, { painScore: next });
                              persistSet(
                                staged?.item ?? item,
                                { ...(staged?.set ?? set), painScore: next },
                                (staged?.set ?? set).completed,
                              );
                              if (next > 0) setPainFlag(true);
                            }}
                            className={cn(
                              "hidden h-10 items-center justify-center gap-1 rounded-md border text-[10px] font-semibold sm:flex",
                              (set.painScore ?? 0) === 0
                                ? "border-line bg-surface text-muted"
                                : (set.painScore ?? 0) === 3
                                  ? "border-bad/40 bg-bad/15 text-bad"
                                  : "border-warn/40 bg-warn/10 text-warn",
                            )}
                          >
                            {(set.painScore ?? 0) === 0 ? "None" : <><AlertTriangle className="size-3" /> {set.painScore}</>}
                          </button>
                          <Button
                            size="iconSm"
                            variant={set.completed ? "primary" : "secondary"}
                            aria-label={set.completed ? `Mark set ${set.setNumber} incomplete` : `Complete set ${set.setNumber}`}
                            aria-pressed={set.completed}
                            aria-busy={pendingSet === set.id}
                            disabled={item.skipped}
                            className="h-10 w-10 justify-self-center sm:w-11"
                            onClick={() => {
                              const staged = takeStaged(set.id);
                              const target = staged?.set ?? set;
                              void persistSet(staged?.item ?? item, target, !target.completed);
                            }}
                          >
                            {pendingSet === set.id ? (
                              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                            ) : set.completed ? (
                              <Check className="size-4" />
                            ) : (
                              <span className="text-[11px] font-semibold">Log</span>
                            )}
                          </Button>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="iconSm"
                              aria-label="Save set note"
                              title="Save set note"
                              onClick={() => {
                                const staged = takeStaged(set.id);
                                const target = staged?.set ?? set;
                                void persistSet(staged?.item ?? item, target, target.completed);
                              }}
                              disabled={pendingSet === set.id}
                            >
                              <Save className="size-3.5" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          const result = await addSetAction(item.id);
                          if (!result.ok) {
                            toast.error(result.error ?? "Could not add a set.");
                            return;
                          }
                          router.refresh();
                        }}
                      >
                        <Plus className="size-3.5" /> Add set
                      </Button>
                      <span className="text-[11px] text-muted-2">
                        {item.maxLoadKg != null ? `Restriction: max ${item.maxLoadKg} kg per side · ` : ""}
                        Logging a set is always manual.
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs leading-relaxed text-muted">
                    This movement cannot be logged. Choose an approved alternative or record clinician limits first.
                  </p>
                )}

                {notesOpen ? (
                  <div className="mt-3 border-t border-line pt-3">
                    <Field label="Exercise notes" htmlFor={`notes-${item.id}`} hint="Saved when the field loses focus.">
                      <Textarea
                        id={`notes-${item.id}`}
                        className="min-h-16 text-xs"
                        defaultValue={item.notes ?? ""}
                        onBlur={async (event) => {
                          const result = await updateExerciseNoteAction(item.id, event.target.value);
                          if (!result.ok) toast.error(result.error ?? "Could not save the note.");
                        }}
                        placeholder="Technique cues, pain location, equipment used…"
                      />
                    </Field>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="size-5" />}
          title="This session has no exercises"
          description="The planned day may have been edited after starting. Return to the program and start the session again."
        />
      ) : null}

      {/* Rest timer bar */}
      <div className="fixed inset-x-0 bottom-[60px] z-30 px-3 lg:bottom-6 lg:left-[268px] lg:right-6 lg:px-0">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 rounded-card border border-line-strong bg-surface/95 p-2.5">
          <div className="flex items-center gap-2.5">
            <span className={cn("grid size-9 place-items-center rounded-md border", restEndsAt ? "border-accent/40 bg-accent-soft text-accent" : "border-line bg-elevated text-muted")}>
              <Timer className="size-4" />
            </span>
            <div>
              <p className="text-[11px] text-muted-2">Rest timer</p>
              <p className="data-figure text-lg font-bold tabular-nums">{restEndsAt ? formatRest(restRemaining) : formatRest(restDuration)}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="sm" onClick={() => adjustRest(-15)} disabled={!restEndsAt}>
              −15
            </Button>
            <Button variant="secondary" size="sm" onClick={() => adjustRest(15)} disabled={!restEndsAt}>
              +15
            </Button>
            <Button variant="ghost" size="iconSm" onClick={toggleRest} aria-label={restRunning ? "Pause rest timer" : "Resume rest timer"} disabled={!restEndsAt && restRemaining === 0}>
              {restRunning ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            </Button>
            <Button variant="ghost" size="iconSm" aria-label="Reset rest timer" onClick={() => { setRestEndsAt(null); setRestRemaining(0); setRestRunning(false); window.localStorage.removeItem(`hhc-rest-${sessionId}`); }}>
              <X className="size-3.5" />
            </Button>
            <Select
              aria-label="Default rest duration"
              className="h-8 w-[86px] text-xs"
              value={restDuration}
              onChange={(event) => setRestDuration(Number(event.target.value))}
            >
              {[45, 60, 75, 90, 120, 150, 180, 240].map((value) => (
                <option key={value} value={value}>{value}s</option>
              ))}
            </Select>
            <Button size="sm" onClick={() => startRest(restDuration)}>
              Start
            </Button>
          </div>
        </div>
      </div>

      {/* Finish dialog */}
      <Dialog open={finishOpen} onOpenChange={setFinishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finish this workout?</DialogTitle>
            <DialogDescription>
              {completedSets} of {totalSets} sets are logged. Sessions with no logged sets cannot be finished. This
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              formData.set("sessionId", sessionId);
              setBusy(true);
              // Do not lose edits made in the last few seconds before finishing.
              for (const staged of Array.from(stagedSets.current.values())) {
                await persistSet(staged.item, staged.set, staged.set.completed);
              }
              const result = await finishWorkoutAction(formData);
              setBusy(false);
              if (!result.ok) {
                toast.error(result.error ?? "Could not finish the session.");
                return;
              }
              toast.success("Workout saved.");
              setFinishOpen(false);
              router.push(`/tracker/${sessionId}`);
              router.refresh();
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label="Perceived exertion (RPE 1–10)" htmlFor="rpe">
                <Input id="rpe" name="perceivedExertion" type="number" min={1} max={10} defaultValue={8} />
              </Field>
              <Field label="Overall RIR" htmlFor="rir">
                <Input id="rir" name="overallRir" type="number" min={0} max={5} defaultValue={2} />
              </Field>
            </div>
            <Field label="Session notes" htmlFor="session-notes">
              <Textarea id="session-notes" name="notes" className="min-h-20 text-sm" placeholder="What went well, what to change next time, any symptoms." />
            </Field>
            {painFlag ? (
              <Alert tone="warn">
                <AlertDescription>
                  You reported pain or discomfort during this session. Consider stopping the affected movement and
                  seeking clinical guidance if it persists or worsens.
                </AlertDescription>
              </Alert>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setFinishOpen(false)} disabled={busy}>
                Keep training
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Check className="size-4" />}{" "}
                Finish &amp; save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Discard dialog */}
      <Dialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard this session?</DialogTitle>
            <DialogDescription>
              All sets logged in this session will be deleted. Completed sessions cannot be discarded.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDiscardOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={async () => {
                setBusy(true);
                const result = await discardSessionAction(sessionId);
                setBusy(false);
                if (!result.ok) {
                  toast.error(result.error ?? "Could not discard.");
                  return;
                }
                toast.success("Session discarded.");
                router.push("/tracker");
              }}
              disabled={busy}
            >
              <Trash2 className="size-4" /> Discard
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Substitution dialog */}
      <Dialog open={Boolean(substituting)} onOpenChange={(open) => (open ? null : setSubstituting(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Substitute {substituting?.name}</DialogTitle>
            <DialogDescription>
              Options are checked against your medical restrictions. Substitution is only allowed before you log a set.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-1.5">
            {substituting?.substitutes.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  disabled={option.access === "blocked"}
                  onClick={async () => {
                    if (!substituting) return;
                    setBusy(true);
                    const result = await substituteExerciseAction(substituting.id, option.id);
                    setBusy(false);
                    if (!result.ok) {
                      toast.error(result.error ?? "Could not substitute.");
                      return;
                    }
                    toast.success(result.message ?? "Exercise substituted.");
                    setSubstituting(null);
                    router.refresh();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md border border-line bg-elevated px-3 py-2.5 text-left text-sm transition-colors hover:border-line-strong",
                    option.access === "blocked" && "cursor-not-allowed opacity-55",
                  )}
                >
                  <span>
                    <span className="font-medium text-foreground">{option.name}</span>
                    <span className="mt-0.5 block text-[11px] text-muted">
                      {option.access === "blocked" ? "Blocked by medical restrictions" : option.access === "restricted" ? "Permitted with limits" : "Available"}
                    </span>
                  </span>
                  {option.access === "blocked" ? <Lock className="size-4 text-warn" /> : <Repeat2 className="size-4 text-muted" />}
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      <div className="rounded-card border border-line bg-surface p-4">
        <SectionHeading title="Session rules" />
        <ul className="mt-2 grid gap-1 text-[11px] leading-relaxed text-muted sm:grid-cols-2">
          <li>· Every set must be marked complete by you; nothing is pre-ticked.</li>
          <li>· RIR means reps still available at the end of the set.</li>
          <li>· Pain scores above zero hold progression and are shown in history.</li>
          <li>· A session only becomes history when you finish it.</li>
        </ul>
      </div>
    </div>
  );
}
