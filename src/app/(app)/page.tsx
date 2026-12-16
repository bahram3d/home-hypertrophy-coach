import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Dumbbell,
  Footprints,
  Lock,
  Moon,
  PersonStanding,
  ShieldAlert,
  Utensils,
} from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { getMedicalContext, accessFor } from "@/lib/medical-service";
import { parseList } from "@/lib/json";
import {
  currentWeekNumber,
  dayKey,
  dayKeyToDate,
  formatDay,
  formatDayShort,
  isoWeekday,
  mondayOfWeek,
  todayUTC,
  weekdayName,
} from "@/lib/dates";
import { computeReadiness } from "@/lib/readiness";
import { formatWeight, displayWeight } from "@/lib/units";
import { progressPercent } from "@/lib/nutrition";
import { phaseForWeek } from "@/lib/program-template";
import { Badge, EmptyState, PageHeader, Progress, SectionHeading, Stat } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CompletionBars, Sparkline } from "@/components/charts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { StartWorkoutButton, StepsForm } from "@/components/app/quick-actions";
import { AiBriefCard } from "./ai-brief";
import { aiConfigured } from "@/lib/ai";
import { getCalisthenicsOverview } from "@/lib/calisthenics-service";
import { buildCoachRecommendations } from "@/lib/coach";
import { normalizeMuscle } from "@/lib/anatomy";
import { EXERCISE_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function DashboardPage() {
  const { user, profile } = await requireProfile();
  const unit = profile.unitSystem === "imperial" ? "imperial" : "metric";
  const today = todayUTC();
  const todayKey = dayKey();
  const weekday = isoWeekday(today);
  const weekStart = dayKeyToDate(mondayOfWeek(todayKey));
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);
  const todayEnd = new Date(today.getTime() + 86_400_000);

  const program = await db.workoutProgram.findFirst({
    where: { userId: user.id, isActive: true },
    include: { phases: { orderBy: { number: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  const week = program ? currentWeekNumber(program.startDate) : 1;
  const phase = phaseForWeek(week);

  const [todayDay, weekDays, sessionsThisWeek, recentSessions, measurements, nutritionToday, activity, recovery, photos, medical, completedProgramSessions] =
    await Promise.all([
      program
        ? db.workoutDay.findUnique({
            where: { programId_week_dayOfWeek: { programId: program.id, week, dayOfWeek: weekday } },
            include: {
              exercises: { include: { exercise: true }, orderBy: { order: "asc" } },
            },
          })
        : Promise.resolve(null),
      program
        ? db.workoutDay.findMany({
            where: { programId: program.id, week },
            orderBy: { dayOfWeek: "asc" },
          })
        : Promise.resolve([]),
      db.workoutSession.findMany({
        where: { userId: user.id, startedAt: { gte: weekStart, lt: weekEnd } },
        orderBy: { startedAt: "desc" },
      }),
      db.workoutSession.findMany({
        where: { userId: user.id },
        orderBy: { startedAt: "desc" },
        take: 6,
        include: { exercises: { include: { sets: true } } },
      }),
      db.bodyMeasurement.findMany({
        where: { userId: user.id, date: { gte: new Date(today.getTime() - 120 * 86_400_000) } },
        orderBy: { date: "asc" },
      }),
      db.nutritionEntry.findMany({
        where: { userId: user.id, date: { gte: today, lt: todayEnd } },
      }),
      db.dailyActivity.findUnique({ where: { userId_date: { userId: user.id, date: today } } }),
      db.recoveryEntry.findMany({
        where: { userId: user.id, date: { gte: new Date(today.getTime() - 8 * 86_400_000) } },
        orderBy: { date: "desc" },
      }),
      db.progressPhoto.findMany({ where: { userId: user.id }, orderBy: { date: "desc" }, take: 3 }),
      getMedicalContext(user.id),
      db.workoutSession.findMany({
        where: { userId: user.id, status: "completed", ...(program ? { programId: program.id } : {}) },
        select: { workoutDayId: true },
      }),
    ]);

  const since28 = new Date(today.getTime() - 28 * 86_400_000);
  const [calisthenics, coachSessions, volumeSets, completedSessions] = await Promise.all([
    getCalisthenicsOverview(user.id),
    db.workoutSession.findMany({
      where: { userId: user.id, status: "completed", startedAt: { gte: since28 } },
      select: { id: true, title: true, startedAt: true, completedAt: true },
      orderBy: { startedAt: "desc" },
    }),
    db.workoutSet.findMany({
      where: {
        completedAt: { gte: since28 },
        workoutExercise: { session: { userId: user.id, status: "completed" } },
      },
      select: {
        completedAt: true,
        workoutExercise: {
          select: { exercise: { select: { category: true, primaryMuscles: true } } },
        },
      },
    }),
    db.workoutSession.findMany({
      where: { userId: user.id, status: "completed" },
      select: { startedAt: true },
    }),
  ]);

  const muscleStats = new Map<string, { sets7: number; sets28: number; lastTrainedAt: Date | null }>();
  for (const category of EXERCISE_CATEGORIES) {
    muscleStats.set(category, { sets7: 0, sets28: 0, lastTrainedAt: null });
  }
  for (const set of volumeSets) {
    const completedAt = set.completedAt;
    if (!completedAt) continue;
    const primary = parseList(set.workoutExercise.exercise.primaryMuscles)[0];
    const muscle = normalizeMuscle(primary ?? set.workoutExercise.exercise.category);
    const entry = muscleStats.get(muscle) ?? { sets7: 0, sets28: 0, lastTrainedAt: null };
    entry.sets28 += 1;
    if (completedAt.getTime() >= weekStart.getTime()) entry.sets7 += 1;
    if (!entry.lastTrainedAt || completedAt > entry.lastTrainedAt) entry.lastTrainedAt = completedAt;
    muscleStats.set(muscle, entry);
  }

  const weeklyActivity = Array.from({ length: 6 }, (_, index) => {
    const start = new Date(weekStart.getTime() - (5 - index) * 7 * 86_400_000);
    const end = new Date(start.getTime() + 7 * 86_400_000);
    return {
      label: formatDayShort(start),
      value: completedSessions.filter((s) => s.startedAt >= start && s.startedAt < end).length,
    };
  });

  const muscleOverview = Array.from(muscleStats.entries())
    .map(([muscle, entry]) => ({ muscle, sets: entry.sets7, last: entry.lastTrainedAt }))
    .filter((entry) => entry.sets > 0)
    .sort((a, b) => b.sets - a.sets)
    .slice(0, 6);
  const muscleMax = Math.max(1, ...muscleOverview.map((entry) => entry.sets));

  const activeSession = sessionsThisWeek.find((s) => s.status === "active" || s.status === "paused");
  const completedThisWeek = sessionsThisWeek.filter((s) => s.status === "completed");
  const trainingDays = weekDays.filter((d) => d.type === "training");
  const completedDayIds = new Set(completedThisWeek.map((s) => s.workoutDayId));

  const readiness = computeReadiness({
    recovery: recovery.map((r) => ({
      date: dayKey(r.date),
      sleepHours: r.sleepHours,
      sleepQuality: r.sleepQuality,
      soreness: r.soreness,
      energy: r.energy,
      restDay: r.restDay,
    })),
    completedSessionsThisWeek: completedThisWeek.length,
    plannedSessionsThisWeek: trainingDays.length || 4,
    medicalBlocked: !medical.gateOpen,
  });

  const weightEntries = measurements.filter((m) => m.weightKg != null);
  const latestWeight = weightEntries.at(-1)?.weightKg ?? null;
  const firstWeight = weightEntries[0]?.weightKg ?? null;
  const last7 = weightEntries.filter((m) => m.date.getTime() >= today.getTime() - 7 * 86_400_000);
  const weeklyAverage = last7.length
    ? last7.reduce((sum, m) => sum + (m.weightKg ?? 0), 0) / last7.length
    : null;
  const weightDelta = latestWeight != null && firstWeight != null ? latestWeight - firstWeight : null;

  const proteinToday = nutritionToday.reduce((sum, e) => sum + e.proteinG, 0);
  const caloriesToday = nutritionToday.reduce((sum, e) => sum + e.calories, 0);

  const totalPlanned = 48;
  const uniqueCompleted = new Set(completedProgramSessions.map((s) => s.workoutDayId).filter(Boolean)).size;
  const programPct = progressPercent(uniqueCompleted, totalPlanned);

  const todayAccess = todayDay
    ? todayDay.exercises.map((item) => ({ item, access: accessFor(item.exercise, medical) }))
    : [];
  const accessibleCount = todayAccess.filter((entry) => entry.access.state !== "blocked").length;
  const allLocked = todayAccess.length > 0 && accessibleCount === 0;

  const upcoming = program
    ? (
        await db.workoutDay.findMany({
          where: {
            programId: program.id,
            type: "training",
            OR: [
              { week, dayOfWeek: { gt: weekday } },
              { week: week + 1 },
            ],
          },
          orderBy: [{ week: "asc" }, { dayOfWeek: "asc" }],
          take: 3,
          include: { phase: true },
        })
      ).map((day) => ({
        ...day,
        dateLabel:
          day.week === week
            ? `In ${day.dayOfWeek - weekday} day${day.dayOfWeek - weekday === 1 ? "" : "s"}`
            : `Week ${day.week}`,
        weekdayLabel: weekdayName(day.dayOfWeek),
      }))
    : [];

  let nextRecoveryDay: { week: number; dayOfWeek: number; label: string } | null = null;
  if (program) {
    const candidates = await db.workoutDay.findMany({
      where: {
        programId: program.id,
        type: { in: ["recovery", "rest"] },
        OR: [
          { week, dayOfWeek: { gte: weekday } },
          { week: week + 1 },
        ],
      },
      orderBy: [{ week: "asc" }, { dayOfWeek: "asc" }],
      take: 1,
    });
    const candidate = candidates[0];
    if (candidate) {
      nextRecoveryDay = {
        week: candidate.week,
        dayOfWeek: candidate.dayOfWeek,
        label:
          candidate.week === week && candidate.dayOfWeek === weekday
            ? `Today · ${candidate.title}`
            : `${weekdayName(candidate.dayOfWeek)} · ${candidate.title}`,
      };
    }
  }

  const coach = buildCoachRecommendations({
    today,
    sessions: coachSessions.map((session) => ({
      id: session.id,
      title: session.title,
      completedAt: session.completedAt ?? session.startedAt,
    })),
    muscles: Array.from(muscleStats.entries()).map(([muscle, entry]) => ({
      muscle,
      setsLast7: entry.sets7,
      setsLast28: entry.sets28,
      lastTrainedAt: entry.lastTrainedAt,
    })),
    measurements: measurements.map((m) => ({
      date: m.date,
      weightKg: m.weightKg,
      waistCm: m.waistCm,
      chestCm: m.chestCm,
      rightArmCm: m.rightArmCm,
    })),
    readiness: { score: readiness.score, label: readiness.label },
    medicalGateOpen: medical.gateOpen,
    pendingReason: medical.label,
    tracks: calisthenics.ladders.map((ladder) => ({
      key: ladder.key,
      title: ladder.shortTitle,
      currentLabel: ladder.current?.label ?? "",
      currentSlug: ladder.current?.slug ?? null,
      blocked: ladder.blocked,
    })),
    plannedNext:
      todayDay?.type === "training"
        ? {
            title: todayDay.title,
            focus: todayDay.focus,
            muscleGroups: todayDay.exercises.map((item) => item.exercise.category),
          }
        : upcoming[0]
          ? { title: upcoming[0].title, focus: upcoming[0].focus, muscleGroups: [] }
          : null,
  });

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = user.name.split(" ")[0];

  const weightSpark = weightEntries.slice(-14).map((m) => ({ value: m.weightKg ?? 0 }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`Week ${week} of 12 · ${phase.name} · ${formatDay(today)}`}
        title={`${greeting}, ${firstName}.`}
        description={
          program
            ? `You are in ${phase.name.toLowerCase()}, week ${week}. ${
                readiness.score != null ? readiness.summary : "Readiness needs a couple of recovery logs before it can be assessed."
              }`
            : "No active program yet. Create your 12-week template from the program page."
        }
        actions={
          todayDay?.type === "training" ? (
            allLocked ? (
              <Button asChild variant="secondary">
                <Link href="/medical">
                  <ShieldAlert className="size-4" /> Review medical gate
                </Link>
              </Button>
            ) : (
              <StartWorkoutButton
                workoutDayId={todayDay.id}
                label={activeSession ? "Resume workout" : "Start workout"}
                size="lg"
              />
            )
          ) : (
            <Button asChild variant="secondary">
              <Link href="/program">
                <CalendarDays className="size-4" /> View program
              </Link>
            </Button>
          )
        }
      />

      {/* Status strip */}
      <section aria-label="Training status" className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/medical"
          className={cn(
            "group flex items-start justify-between gap-3 rounded-card border p-4 transition-colors",
            medical.gateOpen
              ? "border-line bg-surface hover:border-line-strong"
              : "border-line-strong border-l-4 border-l-accent bg-surface hover:border-l-accent-hover",
          )}
        >
          <div className="flex flex-col gap-1.5">
            <span className="label">Medical clearance</span>
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground-strong">
              {medical.gateOpen ? <CheckCircle2 className="size-4 text-good" /> : <Lock className="size-4 text-accent" />}
              {medical.label}
            </span>
            <span className="text-xs leading-relaxed text-muted">
              {medical.gateOpen
                ? "Restrictions are recorded and enforced inside every session."
                : "Upper-body resistance loading is locked until your clinician's limits are recorded."}
            </span>
          </div>
          <ChevronRight className="mt-1 size-4 shrink-0 text-muted-2 group-hover:text-foreground" />
        </Link>

        <Link
          href="/recovery"
          className="group flex items-start justify-between gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong"
        >
          <div className="flex flex-col gap-1.5">
            <span className="label">Training readiness</span>
            <span className="flex items-baseline gap-2">
              <span className="data-figure text-2xl font-bold">{readiness.score != null ? readiness.score : "—"}</span>
              <span className="text-xs text-muted">{readiness.score != null ? "/ 100" : "no data"}</span>
            </span>
            <span className="text-xs leading-relaxed text-muted">
              {readiness.score != null ? readiness.label : "Log sleep, soreness and energy in Recovery."}
            </span>
          </div>
          <ChevronRight className="mt-1 size-4 shrink-0 text-muted-2 group-hover:text-foreground" />
        </Link>

        <div className="rounded-card border border-line bg-surface p-4">
          <span className="label">Program completion</span>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="data-figure text-2xl font-bold">{programPct}%</span>
            <span className="text-xs text-muted">
              {uniqueCompleted} / {totalPlanned} sessions
            </span>
          </div>
          <Progress value={uniqueCompleted} max={totalPlanned} label="Program completion" className="mt-3" />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* Today's session */}
          <Card>
            <CardHeader className="border-b border-line pb-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="label">{`Today · ${weekdayName(weekday)}`}</span>
                  <h2 className="mt-1 text-xl font-bold">
                    {todayDay ? todayDay.title : "No session planned"}
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {todayDay ? todayDay.focus : "Choose a day in the program or start a recovery day."}
                  </p>
                </div>
                {todayDay ? (
                  <Badge tone={todayDay.type === "training" ? "accent" : "neutral"}>{todayDay.type}</Badge>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {todayDay && todayDay.type === "training" ? (
                <div className="flex flex-col gap-4">
                  {activeSession ? (
                    <Alert tone="info" title="Session in progress">
                      <AlertDescription>
                        Started {formatDay(activeSession.startedAt, { hour: "2-digit", minute: "2-digit" })}. Resume to
                        keep logging sets.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  <ul className="flex flex-col divide-y divide-line/80">
                    {todayAccess.map(({ item, access }, index) => (
                      <li key={item.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                        <span className="mt-0.5 w-5 shrink-0 text-xs tabular-nums text-muted-2">{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/exercises/${item.exercise.slug}`} className="text-sm font-medium text-foreground hover:text-accent">
                              {item.exercise.name}
                            </Link>
                            {access.state === "blocked" ? (
                              <Badge tone="warn">
                                <Lock className="size-2.5" /> Locked
                              </Badge>
                            ) : access.state === "restricted" ? (
                              <Badge tone="warn">Restricted</Badge>
                            ) : access.state === "caution" ? (
                              <Badge tone="neutral">Caution</Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {item.sets} × {item.repMin}-{item.repMax}, RIR {item.targetRir}, rest {item.restSeconds}s
                          </p>
                          {access.state === "blocked" ? (
                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-warn">{access.reasons[0]}</p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    {allLocked ? (
                      <Button asChild variant="secondary">
                        <Link href="/medical">Record clinician limits</Link>
                      </Button>
                    ) : (
                      <StartWorkoutButton
                        workoutDayId={todayDay.id}
                        label={activeSession ? "Resume session" : "Start workout"}
                        size="md"
                      />
                    )}
                    <Button asChild variant="ghost">
                      <Link href={`/program?week=${week}`}>Open week {week}</Link>
                    </Button>
                  </div>
                </div>
              ) : todayDay ? (
                <div className="flex items-start gap-3 rounded-md border border-line bg-elevated p-4">
                  <Moon className="mt-0.5 size-4 text-muted" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{todayDay.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{todayDay.notes ?? todayDay.focus}</p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No program for this date"
                  description="Create or reset your 12-week template to see today's planned session."
                  action={
                    <Button asChild variant="secondary" size="sm">
                      <Link href="/program">Go to program</Link>
                    </Button>
                  }
                />
              )}
            </CardContent>
          </Card>

          {/* Week strip */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <SectionHeading
                title="This week"
                description={`${completedThisWeek.length} of ${trainingDays.length || 0} planned sessions completed`}
              />
              <Badge tone="outline">Week {week}</Badge>
            </CardHeader>
            <CardContent>
              <ol className="grid grid-cols-7 gap-1.5">
                {weekDays.map((day) => {
                  const completed = completedDayIds.has(day.id);
                  const isToday = day.dayOfWeek === weekday;
                  const daySessions = sessionsThisWeek.filter((s) => s.workoutDayId === day.id);
                  const inProgress = daySessions.some((s) => s.status !== "completed");
                  return (
                    <li key={day.id}>
                      <Link
                        href={`/program?week=${week}`}
                        className={cn(
                          "flex min-h-[74px] flex-col items-center justify-center gap-1 rounded-md border px-1 py-2 text-center transition-colors",
                          day.type === "training" ? "border-line bg-elevated hover:border-line-strong" : "border-transparent bg-surface-2/40",
                          isToday && "ring-1 ring-accent/50",
                        )}
                        aria-label={`${weekdayName(day.dayOfWeek)}: ${day.title}${completed ? ", completed" : ""}`}
                      >
                        <span className="text-[11px] text-muted-2">{DAY_SHORT[day.dayOfWeek - 1]}</span>
                        {completed ? (
                          <CheckCircle2 className="size-4 text-good" />
                        ) : inProgress ? (
                          <CircleDashed className="size-4 text-accent" />
                        ) : day.type === "training" ? (
                          <Dumbbell className="size-3.5 text-muted-2" />
                        ) : (
                          <Moon className="size-3.5 text-muted-2" />
                        )}
                        <span className="line-clamp-1 text-[10px] text-muted">{day.type === "training" ? day.title.split(" ")[0] : day.type}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>

          {/* Weekly activity and muscle balance */}
          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <SectionHeading title="Weekly consistency" description="Completed sessions in the last six weeks." />
              </CardHeader>
              <CardContent>
                {completedSessions.length === 0 ? (
                  <p className="text-xs leading-relaxed text-muted">
                    No completed sessions yet. The chart stays empty until you finish a workout.
                  </p>
                ) : (
                  <CompletionBars data={weeklyActivity} />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <SectionHeading title="Muscle groups this week" description="Working sets from logged sets only." />
              </CardHeader>
              <CardContent>
                {muscleOverview.length === 0 ? (
                  <p className="text-xs leading-relaxed text-muted">
                    No sets logged this week. Train a session and the muscle split appears here.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2.5">
                    {muscleOverview.map((entry) => (
                      <li key={entry.muscle} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-foreground">{entry.muscle}</span>
                          <span className="numeric text-muted">
                            {entry.sets} set{entry.sets === 1 ? "" : "s"}
                          </span>
                        </div>
                        <Progress value={entry.sets} max={muscleMax} label={`${entry.muscle} sets this week`} height={4} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Coach notes */}
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <SectionHeading
                title="Coach notes"
                description="Rule based, from your recorded data. The AI brief below is a separate, optional layer."
              />
              <Badge tone="outline">Rules</Badge>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2.5">
                {coach.map((item) => (
                  <li
                    key={item.id}
                    className={cn(
                      "border-l-2 py-1 pl-3",
                      item.tone === "warn"
                        ? "border-l-warn"
                        : item.tone === "good"
                          ? "border-l-good"
                          : "border-l-line-strong",
                    )}
                  >
                    <Link href={item.href} className="group flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground group-hover:text-accent">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.detail}</p>
                      </div>
                      <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-muted-2 group-hover:text-accent" />
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <AiBriefCard configured={aiConfigured()} />

          {/* Recent sessions */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <SectionHeading title="Recent workouts" description="Every entry below is a session you actually logged." />
              <Button asChild variant="ghost" size="sm">
                <Link href="/tracker">History</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentSessions.length === 0 ? (
                <EmptyState
                  icon={<Dumbbell className="size-5" />}
                  title="No workouts logged yet"
                  description="Your history stays empty until you complete a session. Nothing is pre-filled."
                />
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {recentSessions.map((session) => {
                    const sets = session.exercises.flatMap((exercise) => exercise.sets);
                    const completedSets = sets.filter((s) => s.completedAt).length;
                    return (
                      <li key={session.id}>
                        <Link href={`/tracker/${session.id}`} className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-surface-2/40">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{session.title}</p>
                            <p className="mt-0.5 text-xs text-muted">
                              {formatDayShort(session.startedAt)} · Week {session.week} · {completedSets} sets
                            </p>
                          </div>
                          <Badge tone={session.status === "completed" ? "good" : session.status === "paused" ? "warn" : "data"}>
                            {session.status}
                          </Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          {/* Body composition */}
          <Card>
            <CardHeader>
              <SectionHeading title="Body weight" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <Stat label="Latest" value={formatWeight(latestWeight, unit)} />
                <Stat
                  label="7-day average"
                  value={weeklyAverage != null ? formatWeight(weeklyAverage, unit) : "—"}
                />
              </div>
              {weightSpark.length >= 2 ? <Sparkline data={weightSpark} /> : null}
              <div className="flex items-center justify-between border-t border-line pt-2 text-xs">
                <span className="text-muted">Change since first log</span>
                <span className={cn("numeric font-medium", (weightDelta ?? 0) > 0 ? "text-data" : (weightDelta ?? 0) < 0 ? "text-accent" : "text-muted")}>
                  {weightDelta == null
                    ? "—"
                    : `${weightDelta > 0 ? "+" : ""}${displayWeight(weightDelta, unit)} ${unit === "imperial" ? "lb" : "kg"}`}
                </span>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link href="/progress#measurements">Log measurement</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Calisthenics */}
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <SectionHeading title="Calisthenics" description="Bodyweight work next to the dumbbell block." />
              <Badge tone="accent">
                <PersonStanding className="size-3" /> {calisthenics.sessionCount}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Sets this week" value={`${calisthenics.setsThisWeek}`} />
                <Stat label="Reps or seconds" value={`${calisthenics.repsThisWeek}`} />
              </div>
              {calisthenics.currentLevels.length === 0 ? (
                <p className="text-xs leading-relaxed text-muted">
                  No ladder is open yet. Check the medical gate and review the first rungs.
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {calisthenics.currentLevels.map((level) => (
                    <li key={level.title} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted">{level.title}</span>
                      <span className="truncate text-right text-foreground">{level.label}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Button asChild variant="secondary" size="sm">
                <Link href="/calisthenics">
                  <PersonStanding className="size-3.5" /> Open calisthenics
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Daily targets */}
          <Card>
            <CardHeader>
              <SectionHeading title="Today" description="Steps and protein are pulled from your logs." />
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-muted">
                    <Footprints className="size-3.5" /> Steps
                  </span>
                  <span className="numeric text-foreground">
                    {(activity?.steps ?? 0).toLocaleString()} / {(activity?.stepGoal ?? profile.stepGoal).toLocaleString()}
                  </span>
                </div>
                <Progress value={activity?.steps ?? 0} max={activity?.stepGoal ?? profile.stepGoal} label="Steps today" height={5} />
                <StepsForm currentSteps={activity?.steps ?? 0} />
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-muted">
                    <Utensils className="size-3.5" /> Protein
                  </span>
                  <span className="numeric text-foreground">
                    {Math.round(proteinToday)} / {profile.proteinMinG}-{profile.proteinMaxG} g
                  </span>
                </div>
                <Progress value={proteinToday} max={profile.proteinMinG} label="Protein today" height={5} tone={proteinToday >= profile.proteinMinG ? "good" : "accent"} />
                <p className="text-[11px] text-muted-2">
                  {caloriesToday > 0 ? `${Math.round(caloriesToday)} kcal logged today.` : "No meals logged today."}{" "}
                  <Link href="/nutrition" className="text-accent hover:underline">
                    Open nutrition
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Recovery + upcoming */}
          <Card>
            <CardHeader>
              <SectionHeading title="Schedule" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-start gap-2.5 rounded-md border border-line bg-elevated p-3">
                <Moon className="mt-0.5 size-3.5 text-muted" />
                <div>
                  <p className="text-[11px] text-muted-2">Next recovery day</p>
                  <p className="mt-0.5 text-xs font-medium text-foreground">{nextRecoveryDay?.label ?? "Not scheduled"}</p>
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] text-muted-2">Upcoming training</p>
                {upcoming.length === 0 ? (
                  <p className="text-xs text-muted">No further sessions in this block.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {upcoming.map((day) => (
                      <li key={day.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-foreground">{day.title}</span>
                        <span className="shrink-0 text-muted-2">{day.weekdayLabel}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button asChild variant="ghost" size="sm" className="justify-start px-0">
                <Link href="/program">View full 12-week plan <ArrowRight className="size-3.5" /></Link>
              </Button>
            </CardContent>
          </Card>

          {/* Photos */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <SectionHeading title="Progress photos" />
              <Button asChild variant="ghost" size="sm">
                <Link href="/progress#photos">
                  <Camera className="size-3.5" /> Add
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {photos.length === 0 ? (
                <p className="text-xs leading-relaxed text-muted">
                  No photos uploaded. Images are stored privately and served only to your signed-in account.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {photos.map((photo) => (
                    <Link key={photo.id} href="/progress#photos" className="group relative overflow-hidden rounded-md border border-line">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/photos/${photo.id}`}
                        alt={`Progress photo from ${formatDayShort(photo.date)}, ${photo.viewName} view`}
                        className="aspect-[3/4] w-full object-cover motion-reduce:transition-none"
                        loading="lazy"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-[11px] text-white">
                        {formatDayShort(photo.date)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <Activity className="size-3.5 text-muted" />
              <p className="label">Training mode</p>
            </div>
            <p className="mt-1.5 text-sm font-medium capitalize text-foreground">{profile.trainingMode.replace(/_/g, " ")}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {parseList(profile.availableDays).length} available days · {medical.restrictions.length} active restriction
              {medical.restrictions.length === 1 ? "" : "s"}.
            </p>
            <Link href="/philosophy" className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline">
              Compare training modes <ArrowRight className="size-3" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
