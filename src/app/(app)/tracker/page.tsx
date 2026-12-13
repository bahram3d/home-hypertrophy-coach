import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardList, Clock, PlayCircle, Timer } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { currentWeekNumber, dayKey, durationLabel, formatDay, isoWeekday, todayUTC } from "@/lib/dates";
import { weightUnit } from "@/lib/units";
import { Badge, EmptyState, PageHeader, Progress, SectionHeading } from "@/components/ui/display";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { StartWorkoutButton } from "@/components/app/quick-actions";

export const metadata: Metadata = { title: "Workout Tracker" };

export default async function TrackerPage() {
  const { user, profile } = await requireProfile();
  const now = todayUTC();
  const program = await db.workoutProgram.findFirst({ where: { userId: user.id, isActive: true }, orderBy: { createdAt: "desc" } });
  const week = program ? currentWeekNumber(program.startDate) : null;
  const todayDay =
    program && week
      ? await db.workoutDay.findUnique({
          where: { programId_week_dayOfWeek: { programId: program.id, week, dayOfWeek: isoWeekday(now) } },
          include: { exercises: true },
        })
      : null;

  const sessions = await db.workoutSession.findMany({
    where: { userId: user.id },
    orderBy: { startedAt: "desc" },
    take: 40,
    include: { exercises: { include: { sets: true, exercise: { select: { name: true } } } } },
  });

  const active = sessions.filter((s) => s.status !== "completed");
  const completed = sessions.filter((s) => s.status === "completed");
  const unit = profile.unitSystem === "imperial" ? "imperial" : "metric";
  const thisWeekCompleted = completed.filter((s) => s.startedAt.getTime() >= now.getTime() - 6 * 86_400_000).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Training log"
        title="Workout Tracker"
        description="Start a planned session, log every working set, and keep an honest record. A set only counts once you mark it."
        actions={
          todayDay?.type === "training" ? (
            <StartWorkoutButton workoutDayId={todayDay.id} label="Start today's session" size="md" />
          ) : (
            <Button asChild variant="secondary">
              <Link href="/program">Choose a session</Link>
            </Button>
          )
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-surface p-4">
          <p className="label">Sessions logged</p>
          <p className="data-figure mt-1 text-2xl font-bold">{completed.length}</p>
          <p className="mt-1 text-xs text-muted">Across the last 40 sessions</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <p className="label">Completed in last 7 days</p>
          <p className="data-figure mt-1 text-2xl font-bold">{thisWeekCompleted}</p>
          <p className="mt-1 text-xs text-muted">{week ? `Program week ${week}` : "No active program"}</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <p className="label">Today</p>
          <p className="mt-1 text-sm font-medium text-foreground">{formatDay(dayKey())}</p>
          <p className="mt-1 text-xs text-muted">{todayDay ? `${todayDay.title} · ${todayDay.type}` : "No planned day"}</p>
        </div>
      </section>

      {active.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionHeading title="Open sessions" description="A started session stays open until you finish or discard it." />
          {active.map((session) => {
            const completedSets = session.exercises.flatMap((e) => e.sets).filter((s) => s.completedAt).length;
            return (
              <Alert key={session.id} tone="info" title={`${session.title} · week ${session.week}`}>
                <AlertDescription>
                  Started {formatDay(session.startedAt, { hour: "2-digit", minute: "2-digit" })} · {completedSets} sets logged ·{" "}
                  <Badge tone={session.status === "paused" ? "warn" : "accent"}>{session.status}</Badge>
                </AlertDescription>
                <div className="mt-2">
                  <Button asChild size="sm">
                    <Link href={`/tracker/${session.id}`}>
                      <PlayCircle className="size-4" /> Resume session
                    </Link>
                  </Button>
                </div>
              </Alert>
            );
          })}
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <SectionHeading
          title="Session history"
          description="Every row is a session you started. Unfinished sessions are shown as such — never as completed."
        />
        {sessions.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="size-5" />}
            title="No sessions yet"
            description="Start today's planned workout or choose any training day in the program. Nothing will be marked complete automatically."
            action={
              <Button asChild variant="secondary" size="sm">
                <Link href="/program">Open the program</Link>
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.map((session) => {
              const sets = session.exercises.flatMap((exercise) => exercise.sets);
              const working = sets.filter((s) => s.completedAt && !s.isWarmup);
              const volume = working.reduce((sum, s) => sum + (s.weightKg ?? 0) * (s.reps ?? 0), 0);
              const exercisesDone = session.exercises.filter((exercise) => exercise.sets.some((s) => s.completedAt)).length;
              return (
                <li key={session.id}>
                  <Card className="transition-colors hover:border-line-strong">
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/tracker/${session.id}`} className="text-sm font-semibold text-foreground-strong hover:text-accent">
                            {session.title}
                          </Link>
                          <Badge tone={session.status === "completed" ? "good" : session.status === "paused" ? "warn" : "data"}>
                            {session.status}
                          </Badge>
                          <Badge tone="outline">Week {session.week}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {formatDay(session.startedAt)} · {exercisesDone}/{session.exercises.length} exercises · {working.length} working sets
                          {session.completedAt ? ` · ${durationLabel(session.startedAt, session.completedAt)}` : ""}
                          {session.perceivedExertion ? ` · RPE ${session.perceivedExertion}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-[11px] text-muted-2">Volume</p>
                          <p className="numeric text-sm font-medium text-foreground">
                            {Math.round(volume).toLocaleString()} {weightUnit(unit)}
                          </p>
                        </div>
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/tracker/${session.id}`}>
                            {session.status === "completed" ? "View" : "Resume"} <ArrowRight className="size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {week ? (
        <Card>
          <CardHeader>
            <SectionHeading title="Weekly consistency" description="Completed sessions in the current program week." />
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <Progress value={thisWeekCompleted} max={4} label="Sessions this week" className="flex-1" />
            <span className="numeric text-sm text-foreground">{thisWeekCompleted}/4</span>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex items-center gap-2 text-[11px] text-muted-2">
        <Timer className="size-3.5" />
        Rest timers are configurable per set inside a session and default to the prescription.
        <Clock className="ml-2 size-3.5" /> Duration is calculated from your start and finish times.
      </div>
    </div>
  );
}
