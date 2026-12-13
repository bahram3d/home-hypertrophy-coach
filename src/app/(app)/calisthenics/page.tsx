import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleDot,
  Dumbbell,
  Info,
  Lock,
  ShieldAlert,
  Trophy,
  Waves,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCalisthenicsOverview } from "@/lib/calisthenics-service";
import { accessFor, getMedicalContext } from "@/lib/medical-service";
import { HYBRID_SLOTS } from "@/lib/hybrid";
import { formatDay } from "@/lib/dates";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge, EmptyState, PageHeader, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { confirmMilestoneAction, withdrawMilestoneAction } from "@/app/actions/calisthenics";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Calisthenics" };

type SearchParams = Promise<{ recorded?: string; error?: string; track?: string }>;

const ERROR_COPY: Record<string, string> = {
  criteria: "Tick the criteria box before you record a level. A finished workout is not proof of technique.",
  medical: "That movement is still blocked by your medical restrictions. Nothing was recorded.",
  order: "Levels are recorded in order. Confirm the current level first.",
  invalid: "That request could not be read. Try again from the ladder.",
};

export default async function CalisthenicsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const [overview, medical] = await Promise.all([getCalisthenicsOverview(user.id), getMedicalContext(user.id)]);

  const hybridSlugs = Array.from(new Set(HYBRID_SLOTS.flatMap((slot) => slot.options)));
  const hybridRows = await db.exercise.findMany({
    where: { slug: { in: hybridSlugs } },
    select: { slug: true, name: true, category: true, upperBody: true, equipmentNote: true },
  });
  const hybridBySlug = new Map(hybridRows.map((row) => [row.slug, row]));

  const recorded = overview.ladders.flatMap((ladder) => ladder.rungs).find((rung) => rung.slug === params.recorded);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Hybrid training"
        title="Calisthenics"
        description="Bodyweight progressions that run next to the dumbbell program instead of replacing it. Body weight is still load, so every arm-supported movement obeys the same clinician gate."
        actions={
          <Button asChild variant="secondary">
            <Link href="/exercises?band=mobility">Mobility library</Link>
          </Button>
        }
      />

      {params.recorded && recorded ? (
        <Alert tone="good" title="Level recorded">
          <AlertDescription>
            {recorded.label} is now confirmed for {formatDay(new Date())}. The next rung is available, but nothing is
            suggested until you meet its criteria.
          </AlertDescription>
        </Alert>
      ) : null}
      {params.error ? (
        <Alert tone="warn" title="Nothing was recorded">
          <AlertDescription>{ERROR_COPY[params.error] ?? "The request could not be completed."}</AlertDescription>
        </Alert>
      ) : null}
      {!medical.gateOpen ? (
        <Alert tone="medical" title="The arm gate is closed">
          <AlertDescription>
            Upper-body bodyweight work is held back while clearance is pending: {medical.label.toLowerCase()}. Lower-body
            and trunk movements that do not load the left arm stay available at caution.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Numbers */}
      <section aria-label="Calisthenics summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Bodyweight sessions",
            value: overview.sessionCount,
            hint: `${overview.sessionsThisWeek} this week`,
          },
          {
            label: "Working sets this week",
            value: overview.setsThisWeek,
            hint: overview.repsThisWeek > 0 ? `${overview.repsThisWeek} reps or seconds logged` : "No sets logged yet",
          },
          {
            label: "Levels confirmed",
            value: overview.ladders.reduce((total, ladder) => total + ladder.confirmedCount, 0),
            hint: `${overview.ladders.length} ladders tracked`,
          },
          {
            label: "Library",
            value: overview.libraryCount,
            hint: "bodyweight and mobility movements",
          },
        ].map((stat) => (
          <div key={stat.label} className="panel p-4">
            <p className="label">{stat.label}</p>
            <p className="data-figure mt-1 text-3xl font-bold">{stat.value}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{stat.hint}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section aria-label="Progression ladders" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <SectionHeading
                title="Progression ladders"
                description="A rung is confirmed only when you record it and the movement is medically allowed."
              />
              <Badge tone="outline">Nothing advances automatically</Badge>
            </div>

            {overview.ladders.map((ladder) => (
              <Card key={ladder.key} id={`ladder-${ladder.key}`} className="overflow-hidden">
                <CardHeader className="border-b border-line bg-elevated/40">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold">{ladder.title}</h3>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">{ladder.summary}</p>
                    </div>
                    <div className="text-right">
                      <p className="label">Current</p>
                      <p className="text-sm font-semibold text-foreground-strong">
                        {ladder.current ? ladder.current.label : ladder.blocked ? "Medically held" : "Complete"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                    {ladder.rungs.map((rung) => (
                      <span
                        key={rung.slug}
                        className={cn(
                          "h-1 flex-1",
                          rung.status === "confirmed"
                            ? "bg-accent"
                            : rung.status === "current"
                              ? "bg-accent/40"
                              : "bg-surface-3",
                        )}
                      />
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ol className="divide-y divide-line">
                    {ladder.rungs.map((rung, index) => {
                      const blocked = rung.access.state === "blocked";
                      return (
                        <li
                          key={rung.slug}
                          className={cn(
                            "flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-3",
                            rung.status === "current" && "bg-accent/[0.04]",
                          )}
                        >
                          <div className="flex items-center gap-2 sm:w-10 sm:shrink-0">
                            <span className="data-figure text-xs text-muted-2">{String(index + 1).padStart(2, "0")}</span>
                            {rung.status === "confirmed" ? (
                              <CheckCircle2 className="size-4 text-accent" aria-label="Confirmed" />
                            ) : rung.status === "current" ? (
                              <CircleDot className="size-4 text-accent" aria-label="Current level" />
                            ) : (
                              <Lock className="size-3.5 text-muted-2" aria-label="Locked" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/exercises/${rung.slug}`}
                                className="text-sm font-medium text-foreground hover:text-accent"
                              >
                                {rung.label}
                              </Link>
                              {rung.status === "confirmed" ? (
                                <Badge tone="good">Confirmed</Badge>
                              ) : rung.status === "current" ? (
                                blocked ? (
                                  <Badge tone="warn">
                                    <ShieldAlert className="size-2.5" /> Held
                                  </Badge>
                                ) : (
                                  <Badge tone="accent">Current level</Badge>
                                )
                              ) : (
                                <span className="text-[11px] text-muted-2">Locked</span>
                              )}
                              {blocked ? (
                                <span className="text-[11px] text-warn">medical hold</span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-muted">{rung.criteria}</p>
                            {blocked && rung.status !== "confirmed" ? (
                              <p className="mt-1 text-[11px] leading-relaxed text-warn">
                                {rung.access.reasons[0] ?? "Not cleared for this movement."}
                              </p>
                            ) : null}
                            {rung.status === "confirmed" && rung.confirmedAt ? (
                              <p className="mt-1 text-[11px] text-muted-2">
                                Recorded {formatDay(rung.confirmedAt)}
                                {rung.note ? ` · ${rung.note}` : ""}
                              </p>
                            ) : null}
                            {rung.status === "current" && !blocked ? (
                              <form action={confirmMilestoneAction} className="mt-3 flex flex-col gap-2">
                                <input type="hidden" name="slug" value={rung.slug} />
                                <input type="hidden" name="track" value={ladder.key} />
                                <label className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                                  <input
                                    type="checkbox"
                                    name="acknowledged"
                                    required
                                    className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
                                  />
                                  I met this criterion with clean technique, no pain, and normal recovery the next day.
                                </label>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                  <input
                                    type="text"
                                    name="note"
                                    maxLength={280}
                                    placeholder="Optional note: sets, reps, how it felt"
                                    className="min-h-10 flex-1 border border-line bg-background px-2.5 text-xs text-foreground placeholder:text-muted-2"
                                  />
                                  <Button type="submit" size="sm">
                                    Record level
                                  </Button>
                                </div>
                              </form>
                            ) : null}
                            {rung.status === "confirmed" ? (
                              <form action={withdrawMilestoneAction} className="mt-2">
                                <input type="hidden" name="slug" value={rung.slug} />
                                <Button type="submit" variant="ghost" size="sm" className="px-0 text-[11px]">
                                  Withdraw this record
                                </Button>
                              </form>
                            ) : null}
                          </div>
                          <div className="sm:w-24 sm:shrink-0 sm:text-right">
                            <Link
                              href={`/exercises/${rung.slug}`}
                              className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-accent"
                            >
                              Guide <ArrowRight className="size-3" />
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </CardContent>
              </Card>
            ))}
          </section>

          <Card>
            <CardHeader>
              <SectionHeading
                title="Hybrid substitutions"
                description="Each option swaps one dumbbell slot. None of them stack on top of the lift they replace."
              />
            </CardHeader>
            <CardContent className="flex flex-col divide-y divide-line">
              {HYBRID_SLOTS.map((slot) => {
                const options = slot.options
                  .map((slug) => hybridBySlug.get(slug))
                  .filter((row): row is NonNullable<typeof row> => Boolean(row));
                return (
                  <div key={slot.key} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">{slot.title}</p>
                      <span className="text-[11px] text-muted-2">{slot.replaces}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-muted">{slot.volumeNote}</p>
                    <ul className="flex flex-wrap gap-1.5">
                      {options.map((option) => {
                        const access = accessFor(
                          { slug: option.slug, category: option.category, upperBody: option.upperBody },
                          medical,
                        );
                        return (
                          <li key={option.slug}>
                            <Link
                              href={`/exercises/${option.slug}`}
                              className={cn(
                                "inline-flex min-h-8 items-center gap-1 border px-2 py-1 text-[11px] transition-colors",
                                access.state === "blocked"
                                  ? "border-line bg-surface-2 text-muted-2"
                                  : "border-line bg-elevated text-foreground hover:border-accent",
                              )}
                              title={access.state === "blocked" ? access.reasons[0] : option.equipmentNote ?? undefined}
                            >
                              {access.state === "blocked" ? <Lock className="size-2.5" /> : null}
                              {option.name}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader>
              <SectionHeading title="Upcoming bodyweight work" />
            </CardHeader>
            <CardContent>
              {overview.upcoming ? (
                <div className="flex flex-col gap-2">
                  <p className="label">{formatDay(overview.upcoming.date, { weekday: "long", day: "numeric", month: "short" })}</p>
                  <p className="text-sm font-semibold text-foreground-strong">{overview.upcoming.title}</p>
                  <p className="text-xs leading-relaxed text-muted">{overview.upcoming.focus}</p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {overview.upcoming.exercises.map((name) => (
                      <li key={name} className="flex items-center gap-1.5 text-xs text-foreground">
                        <Dumbbell className="size-3 text-muted-2" /> {name}
                      </li>
                    ))}
                  </ul>
                  <Button asChild variant="secondary" size="sm" className="mt-2">
                    <Link href="/program">Open training program</Link>
                  </Button>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-muted">
                  No upcoming programmed day contains a bodyweight movement. Swap one slot in the program, or start a
                  calisthenics session from the tracker.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Personal records" description="Best reps or hold time per movement, from logged sets only." />
            </CardHeader>
            <CardContent>
              {overview.personalRecords.length === 0 ? (
                <p className="text-xs leading-relaxed text-muted">
                  No bodyweight performance is recorded yet. Log a set in the tracker and it appears here.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {overview.personalRecords.map((record) => (
                    <li key={record.slug} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <Link href={`/exercises/${record.slug}`} className="truncate text-xs font-medium text-foreground hover:text-accent">
                          {record.name}
                        </Link>
                        <p className="text-[11px] text-muted-2">{formatDay(record.date)}</p>
                      </div>
                      <span className="data-figure shrink-0 text-sm text-foreground-strong">
                        {record.bestReps > 0 ? `${record.bestReps}` : `${record.bestWeightKg} kg`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="What this section does not assume" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-xs leading-relaxed text-muted">
              <p className="flex items-start gap-2">
                <Info className="mt-0.5 size-3.5 shrink-0 text-muted-2" />
                You do not own a pull-up bar. Pulling starts with bands and a table row, and the ladder says so at every rung.
              </p>
              <p className="flex items-start gap-2">
                <Waves className="mt-0.5 size-3.5 shrink-0 text-muted-2" />
                Body weight is load. A push-up is not a free movement while the left arm is being rehabilitated.
              </p>
              <p className="flex items-start gap-2">
                <Trophy className="mt-0.5 size-3.5 shrink-0 text-muted-2" />
                A completed session does not move you up a level. You record that yourself when the criteria are met.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      {overview.ladders.every((ladder) => ladder.blocked) ? (
        <EmptyState
          title="Every ladder is medically held"
          description="No upper-body rung can start until your clinician's approved movements and limits are recorded."
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/medical">Record clinician limits</Link>
            </Button>
          }
        />
      ) : null}
    </div>
  );
}
