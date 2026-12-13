import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileJson, TrendingDown, TrendingUp } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDaysToKey, dayKey, formatDayShort, todayUTC } from "@/lib/dates";
import { displayWeight, formatLength, formatWeight, weightUnit, type UnitSystem } from "@/lib/units";
import { Badge, PageHeader, Progress as ProgressBar, SectionHeading, Stat } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { AreaTrendChart } from "@/components/charts";
import { cn } from "@/lib/utils";
import {
  CompletionChart,
  ExercisePerformance,
  MeasurementCharts,
  MeasurementDialog,
  MeasurementHistory,
  PhotoManager,
  type MeasurementRow,
  type PerfSeries,
} from "./progress-client";

export const metadata: Metadata = { title: "Progress & Analytics" };

export default async function ProgressPage() {
  const { user, profile } = await requireProfile();
  const unit: UnitSystem = profile.unitSystem === "imperial" ? "imperial" : "metric";
  const now = todayUTC();
  const since = new Date(now.getTime() - 180 * 86_400_000);

  const [measurements, photos, sessions, progressEntries] = await Promise.all([
    db.bodyMeasurement.findMany({
      where: { userId: user.id, date: { gte: new Date(now.getTime() - 365 * 86_400_000) } },
      orderBy: { date: "asc" },
    }),
    db.progressPhoto.findMany({ where: { userId: user.id }, orderBy: { date: "desc" } }),
    db.workoutSession.findMany({
      where: { userId: user.id, status: "completed", startedAt: { gte: since } },
      include: { exercises: { include: { sets: true } } },
      orderBy: { startedAt: "asc" },
    }),
    db.exerciseProgress.findMany({
      where: { userId: user.id, date: { gte: since } },
      include: { exercise: { select: { name: true } } },
      orderBy: { date: "asc" },
    }),
  ]);

  const measurementRows: MeasurementRow[] = measurements.map((row) => ({
    id: row.id,
    date: row.date.toISOString().slice(0, 10),
    weightKg: row.weightKg,
    waistCm: row.waistCm,
    chestCm: row.chestCm,
    shouldersCm: row.shouldersCm,
    leftArmCm: row.leftArmCm,
    rightArmCm: row.rightArmCm,
    thighCm: row.thighCm,
    calfCm: row.calfCm,
    notes: row.notes,
  }));

  const weightRows = measurementRows.filter((row) => row.weightKg != null);
  const latestWeight = weightRows.at(-1);
  const firstWeight = weightRows[0];
  const waistRows = measurementRows.filter((row) => row.waistCm != null);
  const latestWaist = waistRows.at(-1);
  const firstWaist = waistRows[0];

  const recentSessions = sessions.filter((session) => session.startedAt.getTime() >= now.getTime() - 29 * 86_400_000);
  const last7 = sessions.filter((session) => session.startedAt.getTime() >= now.getTime() - 6 * 86_400_000);

  const volumeOf = (list: typeof sessions) =>
    list.reduce(
      (total, session) =>
        total +
        session.exercises
          .flatMap((exercise) => exercise.sets)
          .filter((set) => set.completedAt)
          .reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0),
      0,
    );

  const volume7 = volumeOf(last7);
  const volume30 = volumeOf(recentSessions);

  // Weekly completion and volume for the current and previous 7 ISO weeks.
  const weekly = Array.from({ length: 8 }, (_, index) => {
    const weekOffset = 7 - index;
    const startKey = addDaysToKey(dayKey(), -weekOffset * 7);
    const start = new Date(`${startKey}T00:00:00Z`);
    const end = new Date(start.getTime() + 7 * 86_400_000);
    const weekSessions = sessions.filter((session) => session.startedAt >= start && session.startedAt < end);
    return {
      label: formatDayShort(start),
      completed: weekSessions.length,
      volume: volumeOf(weekSessions),
      start,
    };
  });

  const seriesMap = new Map<string, PerfSeries>();
  for (const entry of progressEntries) {
    const existing =
      seriesMap.get(entry.exerciseId) ??
      ({ exerciseId: entry.exerciseId, name: entry.exercise.name, points: [] } as PerfSeries);
    existing.points.push({
      label: formatDayShort(entry.date),
      date: entry.date.toISOString().slice(0, 10),
      bestWeight: displayWeight(entry.bestWeightKg, unit) ?? 0,
      reps: entry.bestReps,
      volume: Math.round(displayWeight(entry.volumeKg, unit) ?? 0),
    });
    seriesMap.set(entry.exerciseId, existing);
  }
  const series = Array.from(seriesMap.values())
    .filter((item) => item.points.length > 0)
    .sort((a, b) => b.points.length - a.points.length)
    .slice(0, 12);

  const weightDelta =
    latestWeight?.weightKg != null && firstWeight?.weightKg != null ? latestWeight.weightKg - firstWeight.weightKg : null;
  const waistDelta =
    latestWaist?.waistCm != null && firstWaist?.waistCm != null ? latestWaist.waistCm - firstWaist.waistCm : null;

  const photosForClient = photos.map((photo) => ({
    id: photo.id,
    date: photo.date.toISOString().slice(0, 10),
    viewName: photo.viewName,
    notes: photo.notes,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Analytics"
        title="Progress & Analytics"
        description="Body weight, tape measurements, training performance and physique photographs. Charts only plot values you have actually logged."
        actions={
          <>
            <MeasurementDialog unit={unit} triggerLabel="Add measurement" />
            <Button asChild variant="secondary">
              <a href="/api/export?format=json" download>
                <Download className="size-4" /> Export data
              </a>
            </Button>
          </>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat
            label="Body weight"
            value={latestWeight ? formatWeight(latestWeight.weightKg, unit) : "—"}
            hint={latestWeight ? `Last logged ${formatDayShort(latestWeight.date)}` : "No weight logged yet"}
            trend={
              weightDelta != null ? (
                <span className={cn("flex items-center gap-1 text-xs", weightDelta > 0 ? "text-data" : "text-accent")}>
                  {weightDelta > 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                  {displayWeight(Math.abs(weightDelta), unit)} {weightUnit(unit)}
                </span>
              ) : null
            }
          />
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat
            label="Waist"
            value={latestWaist ? formatLength(latestWaist.waistCm, unit) : "—"}
            hint={waistDelta != null ? `${waistDelta > 0 ? "+" : ""}${formatLength(waistDelta, unit)} since first log` : "At least two waist logs needed for change"}
          />
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat
            label="Loaded volume · 7 days"
            value={Math.round(displayWeight(volume7, unit) ?? 0).toLocaleString()}
            unit={weightUnit(unit)}
            hint={`${last7.length} completed session${last7.length === 1 ? "" : "s"} this week`}
          />
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat
            label="Sessions · 30 days"
            value={recentSessions.length}
            hint={`${Math.round(displayWeight(volume30, unit) ?? 0).toLocaleString()} ${weightUnit(unit)} total loaded volume`}
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading title="Measurement trends" description="Charts use every non-empty measurement in the last 12 months." />
        <MeasurementCharts measurements={measurementRows} unit={unit} />
      </section>

      <Card id="measurements">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <SectionHeading title="Measurement history" description="Add, edit or remove entries. Comparison uses the actual dates." />
          <div className="flex flex-wrap gap-2">
            <MeasurementDialog unit={unit} triggerLabel="Add" triggerVariant="secondary" triggerSize="sm" />
            <Button asChild variant="ghost" size="sm">
              <a href="/api/export?format=csv" download>
                <FileJson className="size-3.5" /> CSV
              </a>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <MeasurementHistory measurements={[...measurementRows].reverse()} unit={unit} />
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <SectionHeading title="Weekly workout completion" description="Sessions finished per week." />
          </CardHeader>
          <CardContent>
            <CompletionChart data={weekly.map((week) => ({ label: week.label, value: week.completed }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <SectionHeading title="Weekly training volume" description="Loaded tonnage from completed sets only." />
          </CardHeader>
          <CardContent>
            {weekly.some((week) => week.volume > 0) ? (
              <AreaTrendChart
                data={weekly.map((week) => ({
                  label: week.label,
                  value: Math.round(displayWeight(week.volume, unit) ?? 0),
                }))}
                unit={weightUnit(unit)}
                name="Weekly volume"
              />
            ) : (
              <p className="flex h-[200px] items-center justify-center rounded-md border border-dashed border-line-strong bg-elevated/40 px-4 text-center text-[11px] leading-relaxed text-muted">
                No loaded sets logged in the last eight weeks. Bodyweight work adds no tonnage, so this chart stays
                empty until you log loads.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <SectionHeading
            title="Exercise performance"
            description="Best load, best reps and volume per logged session. No estimated 1RM for rehabilitation-sensitive lifts."
          />
        </CardHeader>
        <CardContent>
          <ExercisePerformance series={series} unit={unit} />
        </CardContent>
      </Card>

      <Card id="photos">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <SectionHeading title="Physique photographs" description="Private uploads with before/after comparison." />
          <Badge tone="neutral">Private</Badge>
        </CardHeader>
        <CardContent>
          <PhotoManager photos={photosForClient} />
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader>
            <SectionHeading title="Data backup & export" description="Your data belongs to you." />
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild variant="secondary">
              <a href="/api/export?format=json" download>
                <Download className="size-4" /> Full JSON backup
              </a>
            </Button>
            <Button asChild variant="ghost">
              <a href="/api/export?format=csv" download>
                Measurements CSV
              </a>
            </Button>
            <p className="text-[11px] leading-relaxed text-muted">
              Photo binaries are not included in the export. Download them individually from the gallery.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeading title="Goal framing" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="text-xs leading-relaxed text-muted">
              Weekly averages matter more than single readings. A waist that holds steady while the arms and chest
              climb is a reasonable recomposition signal over 12 weeks.
            </p>
            <ProgressBar
              value={weightRows.length}
              max={Math.max(4, 12)}
              label="Weight measurements logged"
              tone="data"
            />
            <p className="text-[11px] text-muted-2">{weightRows.length} weight measurements · {waistRows.length} waist measurements</p>
            <Link
              href="/nutrition"
              className="text-[11px] font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Nutrition targets
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
