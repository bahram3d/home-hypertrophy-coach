import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Lock, ShieldAlert, TrendingUp } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getMedicalContext, advancedFor } from "@/lib/medical-service";
import { ADVANCED_TECHNIQUES, PHILOSOPHY_DISCLAIMER, TRAINING_MODES } from "@/content/philosophy";
import { Badge, PageHeader, SectionHeading } from "@/components/ui/display";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Training Philosophy" };

export default async function PhilosophyPage() {
  const { user, profile } = await requireProfile();
  const medical = await getMedicalContext(user.id);
  const advanced = advancedFor(medical, profile.advancedTechniques);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Method"
        title="Training Philosophy"
        description="Mentzer's low-volume principles and Yates' disciplined execution, filtered through modern hypertrophy evidence and the reality of a 47-year-old trainee with a healing arm and 12 lb dumbbells."
        actions={
          <Button asChild variant="secondary">
            <Link href="/medical">
              <ShieldAlert className="size-4" /> Medical &amp; Safety
            </Link>
          </Button>
        }
      />

      <Alert tone="info">
        <AlertDescription>{PHILOSOPHY_DISCLAIMER}</AlertDescription>
      </Alert>

      <section className="grid gap-4 lg:grid-cols-3">
        {TRAINING_MODES.map((mode) => {
          const selected = profile.trainingMode === mode.key;
          return (
            <Card key={mode.key} className={cn("flex flex-col", selected && "border-accent/50")}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="label">{selected ? "Selected mode" : "Educational"}</p>
                    <h2 className="mt-1 text-lg font-bold">{mode.name}</h2>
                  </div>
                  {selected ? <Badge tone="accent">Current</Badge> : null}
                </div>
                <p className="text-xs leading-relaxed text-muted">{mode.tagline}</p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3">
                <div className="rounded-md border border-line bg-elevated p-3">
                  <p className="text-[11px] text-muted-2">Typical volume</p>
                  <p className="mt-0.5 text-xs text-foreground">{mode.volume}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-2">Best for</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{mode.bestFor}</p>
                </div>
                <div className="flex flex-col gap-2">
                  {mode.principles.map((principle) => (
                    <details key={principle.title} className="group rounded border border-line bg-surface/60 p-2.5">
                      <summary className="cursor-pointer text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{principle.title}</summary>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{principle.body}</p>
                    </details>
                  ))}
                </div>
                <div className="mt-auto rounded-md border border-warn/30 bg-warn/5 p-2.5">
                  <p className="text-[11px] text-warn">Cautions</p>
                  <ul className="mt-1 flex list-disc flex-col gap-1 pl-3.5 text-[11px] leading-relaxed text-muted">
                    {mode.cautions.map((caution) => (
                      <li key={caution}>{caution}</li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader>
            <SectionHeading
              title="Advanced technique library"
              description="Educational only. Nothing here is added to the program automatically, and none of it is permitted while a restriction is active."
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {ADVANCED_TECHNIQUES.map((technique) => (
              <div key={technique.key} className="rounded-md border border-line bg-elevated p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{technique.name}</h3>
                  <div className="flex items-center gap-1.5">
                    {technique.requiresClearance ? (
                      <Badge tone={advanced.allowed && profile.advancedTechniques ? "good" : "warn"}>
                        {advanced.allowed && profile.advancedTechniques ? "Permitted" : "Clearance required"}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">Optional</Badge>
                    )}
                  </div>
                </div>
                <dl className="mt-2 grid gap-2 text-[11px] leading-relaxed text-muted">
                  <div>
                    <dt className="inline font-medium text-foreground">What: </dt>
                    <dd className="inline">{technique.what}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-foreground">How: </dt>
                    <dd className="inline">{technique.how}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-foreground">Cost: </dt>
                    <dd className="inline">{technique.cost}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-foreground">Safe use: </dt>
                    <dd className="inline">{technique.safeUse}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </CardContent>
        </Card>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <SectionHeading title="Your status" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">Training mode</span>
                <Badge tone="accent">{TRAINING_MODES.find((mode) => mode.key === profile.trainingMode)?.name}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">Medical gate</span>
                <Badge tone={medical.gateOpen ? "good" : "warn"}>{medical.gateOpen ? "Open with limits" : "Locked"}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">Advanced techniques</span>
                <Badge tone={advanced.allowed && profile.advancedTechniques ? "good" : "neutral"}>
                  {advanced.allowed && profile.advancedTechniques ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">{advanced.reason}</p>
              <Button asChild variant="secondary" size="sm">
                <Link href="/medical">
                  <ShieldAlert className="size-3.5" /> Review or change
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Adaptation choices" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {[
                ["Standard", "Default. Moderate volume, RIR 1-3, repeatable progression."],
                ["Heavy Duty", "Lower volume, higher per-set effort, longer recovery. Suits experienced trainees."],
                ["Blood & Guts", "Strict execution, sequence control, one quality peak set per movement."],
              ].map(([name, description]) => (
                <div key={name} className="rounded-md border border-line bg-elevated p-2.5">
                  <p className="text-xs font-semibold text-foreground">{name}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{description}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-accent" />
              <p className="label">Original sources</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              These summaries are adaptations, not reproductions. The original Heavy Duty and Blood &amp; Guts
              routines were not designed for a natural trainee in a home gym, and are not endorsed here.
            </p>
          </div>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              {advanced.allowed && profile.advancedTechniques ? (
                <TrendingUp className="size-4 text-good" />
              ) : (
                <Lock className="size-4 text-muted" />
              )}
              <p className="label">Enforcement</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {advanced.allowed && profile.advancedTechniques
                ? "Advanced techniques may be applied manually if you choose, but they are still excluded from automated progression."
                : "Advanced techniques are disabled. The medical gate or your settings must change first."}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
