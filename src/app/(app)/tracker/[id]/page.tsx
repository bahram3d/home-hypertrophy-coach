import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Dumbbell } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { getMedicalContext, accessFor } from "@/lib/medical-service";
import { SUBSTITUTIONS } from "@/lib/program-template";
import { durationLabel, formatDay, formatDayShort } from "@/lib/dates";
import { displayWeight, weightUnit, type UnitSystem } from "@/lib/units";
import { Badge, KeyValue, PageHeader, Stat } from "@/components/ui/display";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { SessionLogger, type LoggerItem } from "./session-logger";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const session = await db.workoutSession.findUnique({ where: { id }, select: { title: true } });
  return { title: session ? session.title : "Workout" };
}

export default async function TrackerSessionPage({ params }: Params) {
  const { id } = await params;
  const { user, profile } = await requireProfile();
  const unit: UnitSystem = profile.unitSystem === "imperial" ? "imperial" : "metric";

  const session = await db.workoutSession.findUnique({
    where: { id },
    include: {
      workoutDay: { include: { exercises: true } },
      exercises: {
        include: {
          exercise: true,
          sets: { orderBy: { setNumber: "asc" } },
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!session || session.userId !== user.id) notFound();

  const medical = await getMedicalContext(user.id);
  const exerciseIds = session.exercises.map((item) => item.exerciseId);
  const progress = await db.exerciseProgress.findMany({
    where: { userId: user.id, exerciseId: { in: exerciseIds } },
    orderBy: { date: "desc" },
  });
  const previousByExercise = new Map<string, (typeof progress)[number]>();
  for (const entry of progress) {
    if (!previousByExercise.has(entry.exerciseId)) previousByExercise.set(entry.exerciseId, entry);
  }

  const allExercises = await db.exercise.findMany({
    select: { id: true, slug: true, name: true, category: true, upperBody: true },
  });
  const bySlug = new Map(allExercises.map((exercise) => [exercise.slug, exercise]));

  function buildSubstitutes(slug: string): LoggerItem["substitutes"] {
    const suggested = (SUBSTITUTIONS[slug] ?? [])
      .map((value) => bySlug.get(value))
      .filter((value): value is (typeof allExercises)[number] => Boolean(value));
    const fallback = allExercises.filter((exercise) => exercise.slug !== slug && !suggested.some((s) => s.id === exercise.id));
    const seen = new Set<string>();
    return [...suggested, ...fallback]
      .filter((exercise) => {
        if (seen.has(exercise.id)) return false;
        seen.add(exercise.id);
        return true;
      })
      .map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        slug: exercise.slug,
        access: accessFor(exercise, medical).state,
      }))
      .filter((exercise) => exercise.access !== "blocked" || suggested.some((s) => s.id === exercise.id))
      .slice(0, 6);
  }

  const loggerItems: LoggerItem[] = session.exercises.map((item) => {
    const access = accessFor(item.exercise, medical);
    const prescriptionRow =
      session.workoutDay?.exercises.find((row) => row.exerciseId === item.exerciseId) ??
      session.workoutDay?.exercises.find((row) => row.exerciseId === item.substitutedFor) ??
      null;
    const previous = previousByExercise.get(item.exerciseId);
    return {
      id: item.id,
      exerciseId: item.exerciseId,
      name: item.exercise.name,
      slug: item.exercise.slug,
      category: item.exercise.category,
      notes: item.notes,
      skipped: item.skipped,
      access: access.state,
      reasons: access.reasons,
      maxLoadKg: access.maxLoadKg,
      avoidFailure: access.avoidFailure,
      prescription: prescriptionRow
        ? {
            sets: prescriptionRow.sets,
            repMin: prescriptionRow.repMin,
            repMax: prescriptionRow.repMax,
            restSeconds: prescriptionRow.restSeconds,
            targetRir: prescriptionRow.targetRir,
            tempo: prescriptionRow.tempo,
            notes: prescriptionRow.notes,
          }
        : null,
      previous: previous
        ? {
            date: formatDayShort(previous.date),
            summary: `${previous.topSetSummary}${previous.volumeKg ? ` · ${Math.round(previous.volumeKg)} kg volume` : ""}`,
          }
        : null,
      sets: item.sets.map((set) => ({
        id: set.id,
        setNumber: set.setNumber,
        weightKg: set.weightKg,
        reps: set.reps,
        rir: set.rir,
        painScore: set.painScore,
        notes: set.notes,
        completed: Boolean(set.completedAt),
        tempo: set.tempo,
      })),
      substitutes: buildSubstitutes(item.exercise.slug),
    };
  });

  if (session.status === "completed") {
    const allSets = session.exercises.flatMap((item) => item.sets).filter((set) => set.completedAt && !set.isWarmup);
    const volume = allSets.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0);
    const totalReps = allSets.reduce((sum, set) => sum + (set.reps ?? 0), 0);
    return (
      <div className="flex flex-col gap-6">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-2 px-0">
            <Link href="/tracker">
              <ArrowLeft className="size-3.5" /> All sessions
            </Link>
          </Button>
          <PageHeader
            eyebrow={`Week ${session.week} · ${formatDay(session.startedAt)}`}
            title={session.title}
            description={`Completed ${session.completedAt ? formatDay(session.completedAt, { hour: "2-digit", minute: "2-digit" }) : ""}. This log is read-only.`}
            actions={
              <Badge tone="good">
                <CheckCircle2 className="size-3" /> Completed
              </Badge>
            }
          />
        </div>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card border border-line bg-surface p-4">
            <Stat label="Working sets" value={allSets.length} />
          </div>
          <div className="rounded-card border border-line bg-surface p-4">
            <Stat label="Total reps" value={totalReps} />
          </div>
          <div className="rounded-card border border-line bg-surface p-4">
            <Stat label="Loaded volume" value={Math.round(volume).toLocaleString()} unit={weightUnit(unit)} hint="Bodyweight sets add no load to this figure." />
          </div>
          <div className="rounded-card border border-line bg-surface p-4">
            <Stat
              label="Duration"
              value={session.completedAt ? durationLabel(session.startedAt, session.completedAt) : "—"}
              hint={session.perceivedExertion ? `RPE ${session.perceivedExertion} · RIR ${session.overallRir ?? "—"}` : `Started ${formatDay(session.startedAt, { hour: "2-digit", minute: "2-digit" })}`}
            />
          </div>
        </section>

        {session.painReported ? (
          <Alert tone="warn" title="Pain or discomfort was reported in this session">
            <AlertDescription>
              If symptoms are new, worsening, or include swelling, weakness or numbness, stop the affected movement and
              seek clinical guidance. Progression suggestions for affected exercises are suppressed.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex flex-col gap-4">
            {session.exercises.map((item) => {
              const working = item.sets.filter((set) => set.completedAt && !set.isWarmup);
              return (
                <Card key={item.id}>
                  <CardHeader className="flex-row items-center justify-between border-b border-line pb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground-strong">{item.exercise.name}</h3>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {item.exercise.category} · {working.length} working sets
                        {item.substitutedFor ? " · substituted" : ""}
                        {item.skipped ? " · skipped" : ""}
                      </p>
                    </div>
                    <Badge tone={working.length > 0 ? "good" : "neutral"}>{working.length > 0 ? "Logged" : "No sets"}</Badge>
                  </CardHeader>
                  <CardContent className="pt-3">
                    {item.sets.length === 0 ? (
                      <p className="text-xs text-muted">No set rows were created for this exercise.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-line text-[11px] text-muted-2">
                              <th className="py-1.5 pr-2 font-medium">Set</th>
                              <th className="py-1.5 pr-2 font-medium">Weight</th>
                              <th className="py-1.5 pr-2 font-medium">Reps</th>
                              <th className="py-1.5 pr-2 font-medium">RIR</th>
                              <th className="py-1.5 pr-2 font-medium">Pain</th>
                              <th className="py-1.5 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {item.sets.map((set) => (
                              <tr key={set.id} className="border-b border-line/50 last:border-0">
                                <td className="py-1.5 pr-2 tabular-nums text-muted">{set.setNumber}</td>
                                <td className="py-1.5 pr-2 tabular-nums">
                                  {set.weightKg != null ? `${displayWeight(set.weightKg, unit)} ${weightUnit(unit)}` : "BW"}
                                </td>
                                <td className="py-1.5 pr-2 tabular-nums">{set.reps ?? "—"}</td>
                                <td className="py-1.5 pr-2 tabular-nums">{set.rir ?? "—"}</td>
                                <td className="py-1.5 pr-2 tabular-nums">{(set.painScore ?? 0) > 0 ? `${set.painScore}/3` : "—"}</td>
                                <td className="py-1.5">
                                  {set.completedAt ? <span className="text-good">Completed</span> : <span className="text-muted-2">Not logged</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {item.notes ? <p className="mt-2 text-[11px] leading-relaxed text-muted">Note: {item.notes}</p> : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <aside className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <h3 className="text-sm font-semibold">Session details</h3>
              </CardHeader>
              <CardContent className="flex flex-col">
                <KeyValue label="Status">{session.status}</KeyValue>
                <KeyValue label="Week">{session.week}</KeyValue>
                <KeyValue label="Started">{formatDay(session.startedAt, { hour: "2-digit", minute: "2-digit" })}</KeyValue>
                <KeyValue label="Completed">{session.completedAt ? formatDay(session.completedAt, { hour: "2-digit", minute: "2-digit" }) : "—"}</KeyValue>
                <KeyValue label="Perceived exertion">{session.perceivedExertion ?? "—"}</KeyValue>
                <KeyValue label="Overall RIR">{session.overallRir ?? "—"}</KeyValue>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h3 className="text-sm font-semibold">Session notes</h3>
              </CardHeader>
              <CardContent>
                {session.notes ? (
                  <p className="whitespace-pre-line text-xs leading-relaxed text-muted">{session.notes}</p>
                ) : (
                  <p className="text-xs text-muted">No notes recorded for this session.</p>
                )}
              </CardContent>
            </Card>

            <div className="flex flex-col gap-2">
              <Button asChild variant="secondary">
                <Link href="/progress">
                  <Dumbbell className="size-4" /> View performance charts
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/program">
                  <Clock className="size-4" /> Back to program
                </Link>
              </Button>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <SessionLogger
      sessionId={session.id}
      title={session.title}
      subtitle={`Week ${session.week} · session ${session.status}`}
      status={session.status}
      items={loggerItems}
      unit={unit}
      startedAt={formatDay(session.startedAt, { hour: "2-digit", minute: "2-digit" })}
      painReported={session.painReported}
    />
  );
}
