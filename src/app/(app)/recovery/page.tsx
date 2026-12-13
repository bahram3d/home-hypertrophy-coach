import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Footprints, Moon, ShieldAlert, Sparkles } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDaysToKey, currentWeekNumber, dayKey, formatDay, formatDayShort, isoWeekday, parseDayKey, weekdayName } from "@/lib/dates";
import { computeReadiness } from "@/lib/readiness";
import { isConsolidationWeek } from "@/lib/program-template";
import { Badge, EmptyState, PageHeader, Progress, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { MultiTrendChart, TrendChart } from "@/components/charts";
import { StepsForm } from "@/components/app/quick-actions";
import { RecoveryForm, SleepQualityLegend, StepGoalForm, type RecoveryExisting } from "./recovery-client";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Recovery" };

type SearchParams = Promise<{ date?: string }>;

export default async function RecoveryPage({ searchParams }: { searchParams: SearchParams }) {
  const { user, profile } = await requireProfile();
  const params = await searchParams;
  const today = dayKey();
  const selectedDate = params.date && parseDayKey(params.date) ? params.date : today;

  const program = await db.workoutProgram.findFirst({ where: { userId: user.id, isActive: true }, orderBy: { createdAt: "desc" } });
  const week = program ? currentWeekNumber(program.startDate) : 1;
  const weekDays = program
    ? await db.workoutDay.findMany({ where: { programId: program.id, week }, select: { type: true } })
    : [];
  const plannedSessions = weekDays.filter((day) => day.type === "training").length || 4;

  const [entries, activity, selectedEntry, completedSessions] = await Promise.all([
    db.recoveryEntry.findMany({
      where: { userId: user.id, date: { gte: new Date(`${addDaysToKey(today, -29)}T00:00:00Z`) } },
      orderBy: { date: "desc" },
    }),
    db.dailyActivity.findMany({
      where: { userId: user.id, date: { gte: new Date(`${addDaysToKey(today, -13)}T00:00:00Z`) } },
      orderBy: { date: "asc" },
    }),
    db.recoveryEntry.findUnique({
      where: { userId_date: { userId: user.id, date: new Date(`${selectedDate}T00:00:00Z`) } },
    }),
    db.workoutSession.count({
      where: {
        userId: user.id,
        status: "completed",
        startedAt: { gte: new Date(`${addDaysToKey(today, -(isoWeekday(new Date()) - 1))}T00:00:00Z`) },
      },
    }),
  ]);

  const todayActivity = activity.find((item) => item.date.toISOString().slice(0, 10) === today);
  const selectedActivity = activity.find((item) => item.date.toISOString().slice(0, 10) === selectedDate);

  const readiness = computeReadiness({
    recovery: entries.slice(0, 7).map((entry) => ({
      date: dayKey(entry.date),
      sleepHours: entry.sleepHours,
      sleepQuality: entry.sleepQuality,
      soreness: entry.soreness,
      energy: entry.energy,
      restDay: entry.restDay,
    })),
    completedSessionsThisWeek: completedSessions,
    plannedSessionsThisWeek: plannedSessions,
    medicalBlocked: false,
  });

  const existing: RecoveryExisting = selectedEntry
    ? {
        sleepHours: selectedEntry.sleepHours,
        sleepQuality: selectedEntry.sleepQuality,
        soreness: selectedEntry.soreness,
        energy: selectedEntry.energy,
        restingHr: selectedEntry.restingHr,
        restDay: selectedEntry.restDay,
        notes: selectedEntry.notes,
      }
    : null;

  const weekEntries = entries.filter((entry) => entry.date.getTime() >= new Date(`${addDaysToKey(today, -6)}T00:00:00Z`).getTime());
  const average = (values: (number | null)[]) => {
    const numbers = values.filter((value): value is number => value != null);
    return numbers.length ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length : null;
  };

  const avgSleep = average(weekEntries.map((entry) => entry.sleepHours));
  const avgQuality = average(weekEntries.map((entry) => entry.sleepQuality));
  const avgSoreness = average(weekEntries.map((entry) => entry.soreness));
  const avgEnergy = average(weekEntries.map((entry) => entry.energy));
  const restDays = weekEntries.filter((entry) => entry.restDay).length;
  const weeklySteps = activity
    .filter((item) => item.date.getTime() >= new Date(`${addDaysToKey(today, -6)}T00:00:00Z`).getTime())
    .reduce((sum, item) => sum + item.steps, 0);

  const sleepSeries = entries
    .slice(0, 14)
    .reverse()
    .filter((entry) => entry.sleepHours != null)
    .map((entry) => ({ label: formatDayShort(entry.date), value: entry.sleepHours ?? 0 }));

  const wellnessSeries = entries
    .slice(0, 14)
    .reverse()
    .map((entry) => ({
      label: formatDayShort(entry.date),
      energy: entry.energy,
      soreness: entry.soreness,
    }));

  const stepSeries = activity.slice(-7).map((item) => ({
    label: formatDayShort(item.date),
    value: item.steps,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`Recovery · week ${week}${isConsolidationWeek(week) ? " · consolidation" : ""}`}
        title="Recovery"
        description="Sleep, soreness, energy, steps and rest days. Readiness is computed only from data you have logged, and it is never invented."
        actions={
          <Button asChild variant="secondary">
            <Link href="/medical">
              <ShieldAlert className="size-4" /> Medical &amp; Safety
            </Link>
          </Button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <SectionHeading title="Daily recovery log" description="One entry per date; saving again updates it." />
              </div>
              <div className="flex items-center gap-1.5">
                <Button asChild variant="ghost" size="iconSm" aria-label="Previous day">
                  <Link href={`/recovery?date=${addDaysToKey(selectedDate, -1)}`}>
                    <ChevronLeft className="size-4" />
                  </Link>
                </Button>
                <span className="text-xs text-foreground">{selectedDate === today ? "Today" : formatDay(selectedDate)}</span>
                <Button asChild variant="ghost" size="iconSm" aria-label="Next day">
                  <Link href={`/recovery?date=${addDaysToKey(selectedDate, 1)}`}>
                    <ChevronRight className="size-4" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <RecoveryForm date={selectedDate} existing={existing} />
              <div className="mt-3 border-t border-line pt-3">
                <SleepQualityLegend />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <SectionHeading title="Sleep duration" description="Last 14 logged nights." />
              </CardHeader>
              <CardContent>
                {sleepSeries.length >= 2 ? (
                  <TrendChart data={sleepSeries} unit="h" name="Sleep" height={190} color="var(--data)" />
                ) : (
                  <p className="flex h-[190px] items-center justify-center rounded-md border border-dashed border-line-strong bg-elevated/40 px-4 text-center text-[11px] leading-relaxed text-muted">
                    Log sleep on at least two days to draw a trend.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <SectionHeading title="Energy and soreness" description="Self-reported 1-5 scales." />
              </CardHeader>
              <CardContent>
                {wellnessSeries.length >= 2 ? (
                  <MultiTrendChart
                    data={wellnessSeries}
                    height={190}
                    series={[
                      { key: "energy", label: "Energy", color: "var(--data)" },
                      { key: "soreness", label: "Soreness", color: "var(--accent)" },
                    ]}
                  />
                ) : (
                  <p className="flex h-[190px] items-center justify-center rounded-md border border-dashed border-line-strong bg-elevated/40 px-4 text-center text-[11px] leading-relaxed text-muted">
                    Two logged days are needed for this chart.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <SectionHeading title="Recovery history" description="Select a date to edit that entry." />
            </CardHeader>
            <CardContent>
              {entries.length === 0 ? (
                <EmptyState
                  icon={<Moon className="size-5" />}
                  title="No recovery entries yet"
                  description="Log sleep, soreness and energy for two days and the readiness score will activate."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[11px] text-muted-2">
                        <th className="py-2 pr-2 font-medium">Date</th>
                        <th className="py-2 pr-2 font-medium">Sleep</th>
                        <th className="py-2 pr-2 font-medium">Quality</th>
                        <th className="py-2 pr-2 font-medium">Soreness</th>
                        <th className="py-2 pr-2 font-medium">Energy</th>
                        <th className="py-2 pr-2 font-medium">Rest day</th>
                        <th className="py-2 font-medium">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.slice(0, 14).map((entry) => {
                        const key = entry.date.toISOString().slice(0, 10);
                        return (
                          <tr key={entry.id} className={cn("border-b border-line/60 last:border-0", key === selectedDate && "bg-accent-soft/40")}>
                            <td className="py-2 pr-2 whitespace-nowrap">
                              <Link
                                href={`/recovery?date=${key}`}
                                className="text-foreground hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                              >
                                {formatDayShort(key)}
                              </Link>
                            </td>
                            <td className="py-2 pr-2 tabular-nums">{entry.sleepHours != null ? `${entry.sleepHours} h` : "—"}</td>
                            <td className="py-2 pr-2 tabular-nums">{entry.sleepQuality ?? "—"}</td>
                            <td className="py-2 pr-2 tabular-nums">{entry.soreness ?? "—"}</td>
                            <td className="py-2 pr-2 tabular-nums">{entry.energy ?? "—"}</td>
                            <td className="py-2 pr-2">{entry.restDay ? "Yes" : "—"}</td>
                            <td className="max-w-[220px] truncate py-2 text-muted">{entry.notes ?? "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Daily steps" description="Steps come from your logs; the baseline is not a target to triple overnight." />
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-muted">Today</span>
                  <span className="numeric text-foreground">{(todayActivity?.steps ?? 0).toLocaleString()} / {(todayActivity?.stepGoal ?? profile.stepGoal).toLocaleString()}</span>
                </div>
                <Progress value={todayActivity?.steps ?? 0} max={todayActivity?.stepGoal ?? profile.stepGoal} label="Steps today" />
                <StepsForm currentSteps={todayActivity?.steps ?? 0} />
                <p className="text-[11px] text-muted-2">
                  {selectedActivity && selectedDate !== today
                    ? `${formatDay(selectedDate)}: ${selectedActivity.steps.toLocaleString()} steps.`
                    : `Baseline ${profile.dailyStepBaseline.toLocaleString()} steps. Raise the goal by 500 at a time when this is consistently easy.`}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <StepGoalForm currentGoal={profile.stepGoal} baseline={profile.dailyStepBaseline} stepsToday={todayActivity?.steps ?? 0} />
                {stepSeries.length >= 2 ? <TrendChart data={stepSeries} unit="steps" name="Steps" height={120} color="var(--data)" /> : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card className="border-line-strong">
            <CardHeader>
              <SectionHeading title="Training readiness" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-end justify-between">
                <div>
                  <p className="label">Score</p>
                  <p className="data-figure text-4xl font-bold">{readiness.score ?? "—"}</p>
                </div>
                <Badge tone={readiness.band === "primed" ? "good" : readiness.band === "ready" ? "accent" : readiness.band === "moderate" ? "warn" : readiness.band === "under_recovered" ? "bad" : "neutral"}>
                  {readiness.label}
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted">{readiness.summary}</p>
              {readiness.factors.length > 0 ? (
                <ul className="flex flex-col gap-2 border-t border-line pt-3">
                  {readiness.factors.map((factor) => (
                    <li key={factor.label} className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-foreground">{factor.label}</p>
                        <p className="text-[10px] text-muted-2">{factor.detail}</p>
                      </div>
                      <span className={cn("numeric text-[11px] font-semibold", factor.impact > 0 ? "text-good" : factor.impact < 0 ? "text-bad" : "text-muted")}>
                        {factor.impact > 0 ? "+" : ""}{factor.impact}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] leading-relaxed text-muted-2">
                  The score activates after two logged days. The app deliberately shows nothing rather than a guess.
                </p>
              )}
              <p className="text-[11px] text-muted-2">
                {readiness.daysOfData} day{readiness.daysOfData === 1 ? "" : "s"} of data in the last week
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Weekly summary" description="Rolling seven days." />
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {[
                { label: "Average sleep", value: avgSleep != null ? `${avgSleep.toFixed(1)} h` : "—" },
                { label: "Average quality", value: avgQuality != null ? `${avgQuality.toFixed(1)} / 5` : "—" },
                { label: "Average soreness", value: avgSoreness != null ? `${avgSoreness.toFixed(1)} / 5` : "—" },
                { label: "Average energy", value: avgEnergy != null ? `${avgEnergy.toFixed(1)} / 5` : "—" },
                { label: "Rest days logged", value: String(restDays) },
                { label: "Steps (7 days)", value: weeklySteps.toLocaleString() },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5 text-xs last:border-0">
                  <span className="text-muted">{item.label}</span>
                  <span className="numeric font-medium text-foreground">{item.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="This week" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Planned sessions</span>
                <span className="numeric text-foreground">{plannedSessions}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Completed</span>
                <span className="numeric text-foreground">{completedSessions}</span>
              </div>
              <Progress value={completedSessions} max={plannedSessions} label="Weekly completion" className="mt-1" />
              <p className="text-[11px] leading-relaxed text-muted-2">
                {readiness.band === "under_recovered"
                  ? "Poor recovery markers: dropping a set is a programming decision, not a failure."
                  : readiness.band === "primed"
                    ? "Good recovery support for the planned load."
                    : "Follow the plan and keep 1-3 reps in reserve."}
              </p>
            </CardContent>
          </Card>

          <div className="rounded-card border border-accent/30 bg-accent-soft p-4">
            <div className="flex items-center gap-2 text-accent">
              <ShieldAlert className="size-4" />
              <p className="label text-accent">Safety first</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Feeling pain-free is not medical clearance. If you notice new or worsening pain, swelling, weakness,
              numbness or tingling, stop the affected exercise and seek clinical guidance.
            </p>
            <Button asChild variant="ghost" size="sm" className="mt-1 px-0 text-accent">
              <Link href="/medical">Review restrictions</Link>
            </Button>
          </div>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <Sparkles className="size-3.5 text-muted" />
              <p className="label">Recovery basics</p>
            </div>
            <ul className="mt-2 flex flex-col gap-1 text-[11px] leading-relaxed text-muted">
              <li>· Sleep is the strongest recovery lever you control.</li>
              <li>· Soreness that lingers past 72 hours usually means too much volume or a new movement.</li>
              <li>· Steps are low-intensity activity, not a substitute for rest.</li>
              <li>· Rest days are programmed, not skipped sessions.</li>
            </ul>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted-2">
            <Footprints className="size-3.5" /> {weekdayName(isoWeekday(new Date()))} · {formatDay(today)}
          </div>
        </aside>
      </div>
    </div>
  );
}
