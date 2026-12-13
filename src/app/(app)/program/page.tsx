import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, CheckCircle2, Info, Lock, ShieldAlert } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { getMedicalContext, accessFor } from "@/lib/medical-service";
import { PHASES } from "@/lib/program-template";
import { currentWeekNumber, weekdayName } from "@/lib/dates";
import { Badge, PageHeader, Progress, SectionHeading } from "@/components/ui/display";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { WeekView, type ProgramDayView } from "./week-view";
import { ResetProgramButton, StartDateForm } from "./program-controls";

export const metadata: Metadata = { title: "Training Program" };

type SearchParams = Promise<{ week?: string }>;

export default async function ProgramPage({ searchParams }: { searchParams: SearchParams }) {
  const { user } = await requireProfile();
  const params = await searchParams;
  const program = await db.workoutProgram.findFirst({
    where: { userId: user.id, isActive: true },
    include: { phases: { orderBy: { number: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  if (!program) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Program"
          title="No active program"
          description="Create the 12-week template to start planning sessions."
          actions={<ResetProgramButton label="Create program" />}
        />
      </div>
    );
  }

  const currentWeek = currentWeekNumber(program.startDate);
  const parsedWeek = Number(params.week);
  const selectedWeek = Number.isFinite(parsedWeek) && parsedWeek >= 1 && parsedWeek <= 12 ? Math.floor(parsedWeek) : currentWeek;

  const [weekDays, sessions, completedByWeek, medical, allExercises] = await Promise.all([
    db.workoutDay.findMany({
      where: { programId: program.id, week: selectedWeek },
      include: {
        phase: true,
        exercises: { include: { exercise: true }, orderBy: { order: "asc" } },
      },
      orderBy: { dayOfWeek: "asc" },
    }),
    db.workoutSession.findMany({
      where: { userId: user.id, programId: program.id, week: selectedWeek },
      include: { exercises: { include: { sets: true } } },
    }),
    db.workoutSession.findMany({
      where: { userId: user.id, programId: program.id, status: "completed" },
      select: { week: true },
    }),
    getMedicalContext(user.id),
    db.exercise.findMany({ select: { id: true, name: true, category: true, upperBody: true, slug: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
  ]);

  const completedPerWeek = new Map<number, number>();
  for (const session of completedByWeek) {
    completedPerWeek.set(session.week, (completedPerWeek.get(session.week) ?? 0) + 1);
  }

  const dayViews: ProgramDayView[] = weekDays.map((day) => {
    const completedSession = sessions.find((s) => s.workoutDayId === day.id && s.status === "completed");
    const activeSession = sessions.find((s) => s.workoutDayId === day.id && s.status !== "completed");
    return {
      id: day.id,
      week: day.week,
      dayOfWeek: day.dayOfWeek,
      weekday: weekdayName(day.dayOfWeek),
      type: day.type,
      title: day.title,
      focus: day.focus,
      notes: day.notes,
      completed: Boolean(completedSession),
      inProgress: Boolean(activeSession),
      exercises: day.exercises.map((item) => {
        const access = accessFor(item.exercise, medical);
        return {
          id: item.id,
          exerciseId: item.exerciseId,
          name: item.exercise.name,
          slug: item.exercise.slug,
          category: item.exercise.category,
          sets: item.sets,
          repMin: item.repMin,
          repMax: item.repMax,
          restSeconds: item.restSeconds,
          tempo: item.tempo,
          targetRir: item.targetRir,
          notes: item.notes,
          access: access.state,
          lockedReason: access.reasons[0] ?? null,
        };
      }),
    };
  });

  const phase = PHASES.find((p) => selectedWeek >= p.startWeek && selectedWeek <= p.endWeek) ?? PHASES[0];
  const selectedWeekCompleted = completedPerWeek.get(selectedWeek) ?? 0;
  const plannedTrainingDays = weekDays.filter((d) => d.type === "training").length;
  const lockedCount = dayViews.flatMap((d) => d.exercises).filter((e) => e.access === "blocked").length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`12-week program · started ${program.startDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`}
        title="Training Program"
        description="Three four-week phases, four training days and three recovery days. Sets, reps, rest, tempo and effort targets are all editable."
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/philosophy">Training modes</Link>
            </Button>
            <ResetProgramButton label="Reset to template" />
          </>
        }
      />

      <section aria-label="Program phases" className="grid gap-3 md:grid-cols-3">
        {PHASES.map((item) => {
          const isCurrent = selectedWeek >= item.startWeek && selectedWeek <= item.endWeek;
          const objectives = item.objectives;
          return (
            <div
              key={item.number}
              className={cn(
                "rounded-card border bg-surface p-4",
                isCurrent ? "border-accent/50" : "border-line",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="label">Phase {item.number}</span>
                {isCurrent ? <Badge tone="accent">Selected</Badge> : <span className="text-[11px] text-muted-2">Weeks {item.startWeek}-{item.endWeek}</span>}
              </div>
              <h2 className="mt-1.5 text-lg font-bold">{item.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">{item.volumeNote} · {item.intensityNote}</p>
              <ul className="mt-3 flex flex-col gap-1 text-[11px] leading-relaxed text-muted">
                {objectives.slice(0, 3).map((objective) => (
                  <li key={objective} className="flex gap-1.5">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent/70" aria-hidden="true" />
                    {objective}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {!medical.gateOpen ? (
        <Alert tone="medical" title="Upper-body loading is gated">
          <AlertDescription>
            {lockedCount} prescribed movement{lockedCount === 1 ? "" : "s"} in week {selectedWeek} require clinician
            clearance. Lower-body and trunk work remains available. The coach logic will not autosubstitute a locked
            exercise. You choose an approved alternative or record clearance first.
          </AlertDescription>
        </Alert>
      ) : null}

      {medical.gateOpen && medical.restrictions.length > 0 ? (
        <Alert tone="warn" title="Restrictions are active">
          <AlertDescription>
            Load caps and prohibited movements are enforced inside sessions. Review Medical &amp; Safety before
            increasing resistance.
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading
            title={`Week ${selectedWeek}`}
            description={`${phase.name} · ${plannedTrainingDays} training days · ${selectedWeekCompleted} logged this week`}
          />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" disabled={selectedWeek <= 1}>
              <Link href={`/program?week=${Math.max(1, selectedWeek - 1)}`} aria-disabled={selectedWeek <= 1}>
                Previous week
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/program?week=${Math.min(12, selectedWeek + 1)}`} aria-disabled={selectedWeek >= 12}>
                Next week
              </Link>
            </Button>
          </div>
        </div>

        <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-12" aria-label="Program weeks">
          {Array.from({ length: 12 }, (_, index) => index + 1).map((week) => {
            const done = completedPerWeek.get(week) ?? 0;
            const active = week === selectedWeek;
            return (
              <li key={week}>
                <Link
                  href={`/program?week=${week}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-md border text-xs transition-colors",
                    active
                      ? "border-accent bg-accent-soft text-accent"
                      : week === currentWeek
                        ? "border-line-strong bg-surface text-foreground"
                        : "border-line bg-surface/60 text-muted hover:border-line-strong",
                  )}
                >
                  <span className="font-semibold tabular-nums">{week}</span>
                  <span className={cn("size-1.5 rounded-full", done > 0 ? "bg-good" : "bg-line-strong")} aria-hidden="true" />
                  <span className="sr-only">{done} completed sessions</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <WeekView days={dayViews} exercises={allExercises.map(({ id, name, category }) => ({ id, name, category }))} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader>
            <SectionHeading
              title="How the coach adjusts the plan"
              description="The template is a structure. Three inputs change what actually happens on a given day."
            />
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-line bg-elevated p-3">
              <Lock className="size-4 text-accent" />
              <p className="mt-2 text-xs font-semibold text-foreground">Medical clearance</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Restricted movements cannot be logged. Substitutions are checked against the same gate.
              </p>
            </div>
            <div className="rounded-md border border-line bg-elevated p-3">
              <ShieldAlert className="size-4 text-accent" />
              <p className="mt-2 text-xs font-semibold text-foreground">Recovery</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Low readiness suggests trimming a set and raising RIR, not adding volume.
              </p>
            </div>
            <div className="rounded-md border border-line bg-elevated p-3">
              <CalendarRange className="size-4 text-accent" />
              <p className="mt-2 text-xs font-semibold text-foreground">Equipment</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Unconfirmed equipment is flagged, and fixed 12 lb dumbbells shift progression toward reps and tempo.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeading title="Program settings" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <StartDateForm
              defaultDate={program.startDate.toISOString().slice(0, 10)}
              currentWeek={currentWeek}
            />
            <div className="rounded-md border border-line bg-elevated p-3">
              <p className="label">Progress</p>
              <p className="mt-1 text-xs text-muted">
                {selectedWeekCompleted} of {plannedTrainingDays} sessions logged in week {selectedWeek}. Green dots mark
                weeks with at least one completed session.
              </p>
              <Progress value={selectedWeekCompleted} max={plannedTrainingDays} label="Selected week completion" className="mt-2" />
            </div>
            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-2">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Session history is never rewritten when the template is reset. Old sessions remain in your log.
            </div>
            {selectedWeek === currentWeek ? (
              <Badge tone="good" dot>
                <CheckCircle2 className="size-3" /> Current week
              </Badge>
            ) : (
              <p className="text-[11px] text-muted-2">You are viewing week {selectedWeek}; current week is {currentWeek}.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
