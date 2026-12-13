import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink, History, Lock, ShieldAlert, ShieldCheck, TrendingUp, Wrench } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/json";
import { getMedicalContext, accessFor } from "@/lib/medical-service";
import { SUBSTITUTIONS } from "@/lib/program-template";
import { trackForSlug } from "@/content/progressions";
import { HYBRID_SUBSTITUTIONS } from "@/lib/hybrid";
import { formatDay } from "@/lib/dates";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge, KeyValue, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { MovementDiagram, MuscleMap } from "@/components/exercise-visuals";
import { EQUIPMENT_TAGS } from "@/lib/constants";
import { FavoriteButton } from "./favorite-button";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const exercise = await db.exercise.findUnique({ where: { slug }, select: { name: true, category: true } });
  return { title: exercise ? `${exercise.name} — ${exercise.category}` : "Exercise" };
}

export default async function ExerciseDetailPage({ params }: Params) {
  const { slug } = await params;
  const user = await requireUser();
  const exercise = await db.exercise.findUnique({
    where: { slug },
    include: { media: true },
  });
  if (!exercise) notFound();

  const track = trackForSlug(slug);
  const hybridSlugs = HYBRID_SUBSTITUTIONS[slug] ?? [];

  const [medical, favorite, alternatives, appearances, milestones, hybridRows, history, ladderRows] = await Promise.all([
    getMedicalContext(user.id),
    db.exerciseFavorite.findUnique({
      where: { userId_exerciseId: { userId: user.id, exerciseId: exercise.id } },
    }),
    db.exercise.findMany({
      where: { slug: { in: [...SUBSTITUTIONS[slug] ?? []] } },
      select: { slug: true, name: true, category: true, difficulty: true },
    }),
    db.workoutDayExercise.findMany({
      where: { exerciseId: exercise.id, workoutDay: { program: { userId: user.id, isActive: true } } },
      include: { workoutDay: { select: { week: true, dayOfWeek: true, title: true } } },
      orderBy: { workoutDay: { week: "asc" } },
      take: 6,
    }),
    db.calisthenicsMilestone.findMany({
      where: { userId: user.id, levelSlug: { in: track?.rungs.map((rung) => rung.slug) ?? [] } },
      select: { levelSlug: true, status: true, confirmedAt: true },
    }),
    db.exercise.findMany({
      where: { slug: { in: hybridSlugs } },
      select: { slug: true, name: true, category: true, upperBody: true, difficulty: true },
    }),
    db.exerciseProgress.findMany({
      where: { userId: user.id, exerciseId: exercise.id },
      orderBy: { date: "desc" },
      take: 8,
    }),
    db.exercise.findMany({
      where: { slug: { in: track?.rungs.map((rung) => rung.slug) ?? [] } },
      select: { slug: true, category: true, upperBody: true },
    }),
  ]);

  const access = accessFor(
    { slug: exercise.slug, category: exercise.category, upperBody: exercise.upperBody },
    medical,
  );
  const steps = parseList(exercise.executionSteps);
  const mistakes = parseList(exercise.commonMistakes);
  const primary = parseList(exercise.primaryMuscles);
  const secondary = parseList(exercise.secondaryMuscles);
  const equipment = parseList(exercise.equipment);
  const easier = parseList(exercise.easierAlternatives);
  const harder = parseList(exercise.harderAlternatives);
  const externalMedia = exercise.media.filter((m) => m.type === "external-link" && m.url);
  const confirmedRungs = new Set(
    milestones.filter((row) => row.status === "confirmed").map((row) => row.levelSlug),
  );
  let currentAssigned = false;
  const ladderRowBySlug = new Map(ladderRows.map((row) => [row.slug, row]));
  const ladderRungs = (track?.rungs ?? []).map((rung) => {
    const confirmed = confirmedRungs.has(rung.slug);
    const row = ladderRowBySlug.get(rung.slug);
    const accessible =
      !row ||
      accessFor({ slug: row.slug, category: row.category, upperBody: row.upperBody }, medical).state !== "blocked";
    let status: "confirmed" | "current" | "locked" = "locked";
    if (confirmed) status = "confirmed";
    else if (!currentAssigned) {
      status = "current";
      currentAssigned = true;
    }
    return { ...rung, status, accessible };
  });
  const hybridOptions = hybridRows.map((option) => ({
    ...option,
    access: accessFor({ slug: option.slug, category: option.category, upperBody: option.upperBody }, medical),
  }));

  return (
    <article className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href="/exercises" className="hover:text-foreground">Exercise Library</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/exercises?category=${encodeURIComponent(exercise.category)}`} className="hover:text-foreground">
          {exercise.category}
        </Link>
      </nav>

      <header className="flex flex-col gap-4 border-b border-line pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{exercise.category}</Badge>
              <Badge tone={exercise.difficulty === "advanced" ? "warn" : exercise.difficulty === "moderate" ? "data" : "neutral"}>
                {exercise.difficulty}
              </Badge>
              {exercise.unilateral ? <Badge tone="outline">Unilateral</Badge> : null}
              {access.state === "blocked" ? (
                <Badge tone="warn"><Lock className="size-2.5" /> Medically locked</Badge>
              ) : access.state === "restricted" ? (
                <Badge tone="warn">Restricted</Badge>
              ) : null}
            </div>
            <h1 className="text-3xl font-bold sm:text-[2.6rem]">{exercise.name}</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">
              {primary.join(", ")}
              {secondary.length ? ` · secondary: ${secondary.join(", ")}` : ""}
            </p>
          </div>
          <FavoriteButton exerciseId={exercise.id} initial={Boolean(favorite)} />
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader>
              <SectionHeading title="Movement schematic" description="Start and working position, drawn for this app. Arrows and numbered steps show the intended path." />
            </CardHeader>
            <CardContent>
              <MovementDiagram pattern={exercise.pattern} />
            </CardContent>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <SectionHeading title="Starting position" />
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted">{exercise.startingPosition}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <SectionHeading title="Range of motion" />
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted">{exercise.rangeOfMotion}</p>
                <div className="mt-3 rounded-md border border-line bg-elevated p-3">
                  <p className="label">Breathing</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{exercise.breathing}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {track ? (
            <Card>
              <CardHeader>
                <SectionHeading
                  title="Progression ladder"
                  description="A rung moves to confirmed only when you record it in Calisthenics. Nothing advances because a session finished."
                />
              </CardHeader>
              <CardContent className="p-0">
                <ol className="divide-y divide-line">
                  {ladderRungs.map((rung, index) => (
                    <li
                      key={rung.slug}
                      className={`flex items-start gap-3 px-5 py-3 ${rung.slug === slug ? "bg-accent/[0.06]" : ""}`}
                    >
                      <span className="data-figure mt-0.5 text-xs text-muted-2">{String(index + 1).padStart(2, "0")}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/exercises/${rung.slug}`} className="text-sm font-medium text-foreground hover:text-accent">
                            {rung.label}
                          </Link>
                          {rung.status === "confirmed" ? (
                            <Badge tone="good">Confirmed</Badge>
                          ) : rung.status === "current" ? (
                            <>
                              <Badge tone="accent">Current level</Badge>
                              {rung.accessible ? null : <span className="text-[11px] text-warn">medical hold</span>}
                            </>
                          ) : (
                            <span className="text-[11px] text-muted-2">Locked</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted">{rung.criteria}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="border-t border-line px-5 py-3">
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/calisthenics#ladder-${track.key}`}>Open the full ladder</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <SectionHeading title="Movement execution" description="Work through the steps in order. Stop the set when technique changes." />
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-3">
                {steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent-soft text-[11px] font-semibold tabular-nums text-accent">
                      {index + 1}
                    </span>
                    <p className="pt-0.5 text-sm leading-relaxed text-muted">{step}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <SectionHeading title="Common mistakes" />
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2">
                  {mistakes.map((mistake) => (
                    <li key={mistake} className="flex items-start gap-2 text-sm leading-relaxed text-muted">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
                      {mistake}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <SectionHeading title="Safety considerations" />
              </CardHeader>
              <CardContent>
                <Alert tone="medical">
                  <AlertDescription>{exercise.safetyNotes}</AlertDescription>
                </Alert>
                <div className="mt-3 flex flex-col gap-1.5 text-xs text-muted">
                  <p className="font-medium text-foreground">Stop and seek clinical advice for:</p>
                  <p>New or worsening pain, swelling, weakness, numbness or tingling.</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <SectionHeading title="External demonstrations" description="Third-party resources open in a new tab. Attribution and verification dates are recorded." />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {externalMedia.map((media) => (
                <a
                  key={media.id}
                  href={media.url ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-3 rounded-md border border-line bg-elevated p-3 transition-colors hover:border-line-strong"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{media.sourceOrg ?? "External reference"}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">{media.caption}</p>
                    <p className="mt-1 text-[11px] text-muted-2">
                      {media.attribution}, verified {formatDay(media.lastVerified)}
                    </p>
                  </div>
                  <ExternalLink className="mt-0.5 size-4 shrink-0 text-muted transition-colors group-hover:text-accent" />
                </a>
              ))}
              <p className="text-[11px] leading-relaxed text-muted-2">
                Visuals are original schematics; no third-party photography or video is embedded or hotlinked. Follow
                the source link for licensed demonstrations.
              </p>
            </CardContent>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <SectionHeading title="Easier alternatives" />
              </CardHeader>
              <CardContent>
                {easier.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {easier.map((name) => {
                      const match = alternatives.find((a) => a.name === name);
                      return (
                        <li key={name}>
                          {match ? (
                            <Link href={`/exercises/${match.slug}`} className="flex items-center justify-between gap-2 rounded px-1 py-1.5 text-sm text-foreground hover:bg-surface-2 hover:text-accent">
                              {name} <ArrowRight className="size-3.5 shrink-0" />
                            </Link>
                          ) : (
                            <span className="text-sm text-muted">{name}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-xs text-muted">No easier regression recorded.</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <SectionHeading title="Harder alternatives" />
              </CardHeader>
              <CardContent>
                {harder.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {harder.map((name) => {
                      const match = alternatives.find((a) => a.name === name);
                      return (
                        <li key={name}>
                          {match ? (
                            <Link href={`/exercises/${match.slug}`} className="flex items-center justify-between gap-2 rounded px-1 py-1.5 text-sm text-foreground hover:bg-surface-2 hover:text-accent">
                              {name} <ArrowRight className="size-3.5 shrink-0" />
                            </Link>
                          ) : (
                            <span className="text-sm text-muted">{name}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-xs text-muted">No harder variation recorded.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          <Card className={access.state === "blocked" ? "border-warn/40" : undefined}>
            <CardHeader>
              <SectionHeading title="Your access" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                {access.state === "blocked" ? (
                  <Lock className="size-4 text-warn" />
                ) : access.state === "restricted" ? (
                  <ShieldAlert className="size-4 text-warn" />
                ) : (
                  <ShieldCheck className="size-4 text-good" />
                )}
                <span className="text-sm font-medium capitalize">{access.state}</span>
              </div>
              {access.reasons.map((reason) => (
                <p key={reason} className="text-xs leading-relaxed text-muted">{reason}</p>
              ))}
              {access.maxLoadKg != null ? (
                <p className="text-xs text-warn">Load cap: {access.maxLoadKg} kg per side.</p>
              ) : null}
              {access.avoidFailure ? <p className="text-xs text-muted">Forced reps, negatives and failure training are disabled for this movement.</p> : null}
              <Button asChild variant="secondary" size="sm">
                <Link href="/medical">Open Medical &amp; Safety</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Suggested prescription" />
            </CardHeader>
            <CardContent className="flex flex-col">
              <KeyValue label="Working sets">{exercise.recommendedSets}</KeyValue>
              <KeyValue label="Repetitions">{exercise.recommendedReps}</KeyValue>
              <KeyValue label="Rest">{exercise.recommendedRest}</KeyValue>
              <KeyValue label="Tempo">{exercise.tempo}</KeyValue>
              <KeyValue label="Difficulty">{exercise.difficulty}</KeyValue>
              <KeyValue label="Equipment">
                <span className="inline-flex flex-wrap justify-end gap-1">
                  {equipment.map((tag) => (
                    <span key={tag} className="rounded border border-line bg-elevated px-1.5 py-0.5 text-[10px]">
                      {EQUIPMENT_TAGS[tag] ?? tag}
                    </span>
                  ))}
                </span>
              </KeyValue>
            </CardContent>
            <CardContent className="border-t border-line pt-4">
              <p className="text-xs font-semibold text-foreground">Progression rules</p>
              <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-xs leading-relaxed text-muted">
                <li>Add reps within the range before adding load.</li>
                <li>Increase load only when the top of the range is reached with 2+ RIR and technique intact.</li>
                <li>With fixed 12 lb dumbbells, use reps, tempo and band tension.</li>
                <li>No progression is suggested while a medical restriction applies.</li>
              </ul>
            </CardContent>
          </Card>

          {history.length > 0 ? (
            <Card>
              <CardHeader>
                <SectionHeading title="Performance history" description="Top set from each logged session for this movement." />
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y divide-line">
                  {history.map((row) => (
                    <li key={row.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-xs text-foreground">{formatDay(row.date)}</p>
                        <p className="truncate text-[11px] text-muted-2">{row.topSetSummary || "Logged session"}</p>
                      </div>
                      <span className="data-figure shrink-0 text-xs text-foreground-strong">
                        {row.bestReps > 0 ? `${row.bestReps} reps` : `${row.bestWeightKg} kg`}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <SectionHeading title="Performance history" />
              </CardHeader>
              <CardContent>
                <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                  <History className="mt-0.5 size-3.5 shrink-0 text-muted-2" />
                  No sets logged for this movement yet. Performance appears after your first completed session.
                </p>
              </CardContent>
            </Card>
          )}

          {hybridOptions.length > 0 ? (
            <Card>
              <CardHeader>
                <SectionHeading
                  title="Bodyweight swap"
                  description="One swap replaces the lift. Do not add both to the same session."
                />
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-1.5">
                  {hybridOptions.map((option) => (
                    <li key={option.slug}>
                      <Link
                        href={`/exercises/${option.slug}`}
                        className="flex items-center justify-between gap-2 border border-line bg-elevated px-2.5 py-2 text-xs text-foreground transition-colors hover:border-accent"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          {option.access.state === "blocked" ? <Lock className="size-3 shrink-0 text-warn" /> : null}
                          <span className="truncate">{option.name}</span>
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-2">
                          {option.access.state === "blocked" ? "Held" : option.difficulty}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button asChild variant="ghost" size="sm" className="mt-2 justify-start px-0">
                  <Link href="/calisthenics">
                    <TrendingUp className="size-3.5" /> Hybrid training rules
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <SectionHeading title="Muscle map" />
            </CardHeader>
            <CardContent>
              <MuscleMap primaryMuscles={primary} secondaryMuscles={secondary} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="In your program" />
            </CardHeader>
            <CardContent>
              {appearances.length === 0 ? (
                <p className="text-xs leading-relaxed text-muted">
                  Not currently prescribed in the active program. It can still be logged as a substitution.
                </p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {appearances.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-foreground">Week {entry.workoutDay.week} · {entry.workoutDay.title}</span>
                      <span className="shrink-0 text-muted-2">{entry.sets} × {entry.repMin}-{entry.repMax}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Button asChild variant="ghost" size="sm" className="mt-2 justify-start px-0">
                <Link href="/program">Open training program <ArrowRight className="size-3.5" /></Link>
              </Button>
            </CardContent>
          </Card>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2 text-muted">
              <Wrench className="size-3.5" />
              <p className="label">Equipment note</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Check the load and condition of your equipment before each session. Unidentified items stay unconfirmed
              until you record what they actually are.
            </p>
          </div>
        </aside>
      </div>
    </article>
  );
}
