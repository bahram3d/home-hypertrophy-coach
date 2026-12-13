import type { Metadata } from "next";
import Link from "next/link";
import { Lock, Plus, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { getMedicalContext, accessFor, advancedFor } from "@/lib/medical-service";
import { parseList } from "@/lib/json";
import { clearanceLabel } from "@/lib/medical";
import { formatDay } from "@/lib/dates";
import { Badge, EmptyState, PageHeader, SectionHeading, Stat } from "@/components/ui/display";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn, titleCase } from "@/lib/utils";
import {
  AdvancedTechniquesToggle,
  ClearanceDialog,
  RestrictionCard,
  RestrictionDialog,
  SafetyNoticePanel,
  type ClearanceView,
  type RestrictionView,
} from "./medical-client";

export const metadata: Metadata = { title: "Medical & Safety" };

export default async function MedicalPage() {
  const { user, profile } = await requireProfile();
  const [clearanceRecords, restrictions, exercises] = await Promise.all([
    db.medicalClearance.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 1 }),
    db.medicalRestriction.findMany({ where: { userId: user.id }, orderBy: [{ status: "asc" }, { createdAt: "desc" }] }),
    db.exercise.findMany({ select: { slug: true, name: true, category: true, upperBody: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
  ]);

  const medical = await getMedicalContext(user.id);
  const advanced = advancedFor(medical, profile.advancedTechniques);

  const accessCounts = exercises.reduce(
    (acc, exercise) => {
      const access = accessFor(exercise, medical);
      acc[access.state] += 1;
      return acc;
    },
    { blocked: 0, restricted: 0, caution: 0, cleared: 0 } as Record<string, number>,
  );

  const upperBody = exercises.filter((exercise) => exercise.upperBody);
  const blockedUpper = upperBody.filter((exercise) => accessFor(exercise, medical).state === "blocked").length;

  const clearanceRecord = clearanceRecords[0] ?? null;
  const clearanceView: ClearanceView | null = clearanceRecord
    ? {
        status: clearanceRecord.status,
        clinicianName: clearanceRecord.clinicianName,
        clinicianType: clearanceRecord.clinicianType,
        approvedAt: clearanceRecord.approvedAt ? clearanceRecord.approvedAt.toISOString().slice(0, 10) : null,
        approvedMovements: parseList(clearanceRecord.approvedMovements),
        loadRestriction: clearanceRecord.loadRestriction,
        romRestriction: clearanceRecord.romRestriction,
        otherLimitations: clearanceRecord.otherLimitations,
        rehabGuidance: clearanceRecord.rehabGuidance,
        confirmedByUser: clearanceRecord.confirmedByUser,
        confirmedAt: clearanceRecord.confirmedAt ? clearanceRecord.confirmedAt.toISOString() : null,
        updatedAt: clearanceRecord.updatedAt.toISOString(),
      }
    : null;

  const restrictionViews: RestrictionView[] = restrictions.map((restriction) => ({
    id: restriction.id,
    side: restriction.side,
    region: restriction.region,
    restrictionType: restriction.restrictionType,
    status: restriction.status,
    maxLoadKg: restriction.maxLoadKg,
    romLimit: restriction.romLimit,
    guidance: restriction.guidance,
    avoidFailure: restriction.avoidFailure,
    avoidAdvancedTechniques: restriction.avoidAdvancedTechniques,
    exerciseSlugs: parseList(restriction.exerciseSlugs),
    createdAt: restriction.createdAt.toISOString(),
  }));

  const exerciseOptions = exercises.map(({ slug, name, category }) => ({ slug, name, category }));
  const activeRestrictions = restrictionViews.filter((restriction) => restriction.status === "active");
  const gateOpen = medical.gateOpen;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Safety"
        title="Medical & Safety"
        description="The clearance record and restrictions that physically gate resistance loading in this app. Separate left and right limits are supported, and nothing here can be dismissed into an unlock."
        actions={
          <>
            <ClearanceDialog clearance={clearanceView} triggerLabel={clearanceView ? "Update clearance" : "Record clearance"} />
            <RestrictionDialog
              exercises={exerciseOptions}
              trigger={
                <Button>
                  <Plus className="size-4" /> Add restriction
                </Button>
              }
            />
          </>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={cn("rounded-card border p-4", gateOpen ? "border-line bg-surface" : "border-accent/40 bg-accent-soft")}>
          <p className="label">Clearance status</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-foreground-strong">
            {gateOpen ? <ShieldCheck className="size-4 text-good" /> : <ShieldX className="size-4 text-accent" />}
            {clearanceLabel(medical.clearanceInput)}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            {clearanceRecord?.confirmedByUser
              ? `Recorded ${clearanceRecord.confirmedAt ? formatDay(clearanceRecord.confirmedAt) : ""}`
              : "No clinician-confirmed record yet"}
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat label="Active restrictions" value={activeRestrictions.length} hint={`${restrictionViews.length - activeRestrictions.length} resolved`} />
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat
            label="Upper-body movements locked"
            value={blockedUpper}
            hint={`${upperBody.length} upper-body movements in the library`}
          />
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat
            label="Advanced techniques"
            value={advanced.allowed ? (profile.advancedTechniques ? "On" : "Available") : "Locked"}
            hint={advanced.allowed ? "Requires your explicit opt-in" : "Blocked by clearance or restriction"}
          />
        </div>
      </section>

      {!gateOpen ? (
        <Alert tone="medical" title="Upper-body loading is currently withheld">
          <AlertDescription>
            {accessCounts.blocked} of {exercises.length} movements are blocked. Lower-body and trunk work remains
            available with failure training disabled. To unlock upper-body work, record your clinician&apos;s approved
            movements and limits, not a self-assessment.
          </AlertDescription>
          <div className="mt-2">
            <ClearanceDialog clearance={clearanceView} triggerLabel="Record clinician clearance" />
          </div>
        </Alert>
      ) : (
        <Alert tone="good" title="Clearance on record">
          <AlertDescription>
            Upper-body loading is permitted within the recorded limits. Restrictions and load caps are still enforced
            on every set, and failure training remains disabled wherever a restriction applies.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <SectionHeading title="Clearance record" description="What your clinician actually approved." />
              <Badge tone={gateOpen ? "good" : "warn"}>{clearanceLabel(medical.clearanceInput)}</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="label">Clinician</p>
                  <p className="mt-0.5 text-sm text-foreground">{clearanceRecord?.clinicianName || "Not recorded"}</p>
                  <p className="text-[11px] text-muted-2">{clearanceRecord?.clinicianType || ""}</p>
                </div>
                <div>
                  <p className="label">Date approved</p>
                  <p className="mt-0.5 text-sm text-foreground">
                    {clearanceRecord?.approvedAt ? formatDay(clearanceRecord.approvedAt) : "—"}
                  </p>
                </div>
                <div>
                  <p className="label">Load restriction</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{clearanceRecord?.loadRestriction || "None recorded"}</p>
                </div>
                <div>
                  <p className="label">Range-of-motion restriction</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{clearanceRecord?.romRestriction || "None recorded"}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="label">Other limitations</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{clearanceRecord?.otherLimitations || "None recorded"}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="label">Approved movements</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {clearanceView?.approvedMovements.length ? (
                      clearanceView.approvedMovements.map((movement) => (
                        <Badge key={movement} tone="accent">
                          {movement === "*" ? "All movements" : titleCase(movement)}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted">No movements approved.</span>
                    )}
                  </div>
                </div>
                {clearanceRecord?.rehabGuidance ? (
                  <div className="sm:col-span-2 rounded-md border border-line bg-elevated p-3">
                    <p className="label">Rehabilitation guidance</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted">{clearanceRecord.rehabGuidance}</p>
                  </div>
                ) : null}
              </div>
              {clearanceRecord?.confirmedByUser ? (
                <p className="text-[11px] leading-relaxed text-muted-2">
                  Confirmed by you on {clearanceRecord.confirmedAt ? formatDay(clearanceRecord.confirmedAt) : "an unrecorded date"} as
                  reflecting your clinician&apos;s advice. You can withdraw or edit this record at any time.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading
                title="Restrictions"
                description="Active restrictions are enforced server-side on every logged set, not just hidden in the UI."
              />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {restrictionViews.length === 0 ? (
                <EmptyState
                  title="No restrictions recorded"
                  description="Add a side-specific restriction if your clinician limited loading, range of motion or specific movements."
                />
              ) : (
                restrictionViews.map((restriction) => (
                  <RestrictionCard key={restriction.id} restriction={restriction} exercises={exerciseOptions} />
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Enforcement across the app" description="Where these rules appear." />
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                { title: "Training program", body: "Locked movements are marked before you start, with the reason." },
                { title: "Workout sessions", body: "Set logging is refused server-side for blocked movements; load caps are checked." },
                { title: "Substitutions", body: "Replacement exercises are evaluated against the same restrictions." },
                { title: "Progression", body: "No load increase is suggested while a restriction applies." },
              ].map((item) => (
                <div key={item.title} className="rounded-md border border-line bg-elevated p-3">
                  <div className="flex items-center gap-1.5">
                    <Lock className="size-3.5 text-accent" />
                    <p className="text-xs font-semibold text-foreground">{item.title}</p>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <SectionHeading title="Advanced techniques" />
            </CardHeader>
            <CardContent>
              <AdvancedTechniquesToggle
                enabled={profile.advancedTechniques}
                allowed={advanced.allowed}
                reason={advanced.reason}
              />
              <p className="mt-3 text-[11px] leading-relaxed text-muted-2">
                Drop sets, rest-pause, forced reps, negatives and pre-exhaustion are educational only. Enabling this
                does not make them part of the program automatically.
              </p>
              <Button asChild variant="ghost" size="sm" className="mt-1 px-0">
                <Link href="/philosophy">Read the technique library</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Access summary" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {[
                ["Cleared", accessCounts.cleared],
                ["Restricted but allowed", accessCounts.restricted],
                ["Caution only", accessCounts.caution],
                ["Blocked", accessCounts.blocked],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-center justify-between border-b border-line/60 pb-1.5 text-xs last:border-0">
                  <span className="text-muted">{label}</span>
                  <span className="numeric text-foreground">{value}</span>
                </div>
              ))}
              <p className="mt-1 text-[11px] leading-relaxed text-muted-2">
                Counts cover all {exercises.length} library movements, including ones outside your current program.
              </p>
            </CardContent>
          </Card>

          <SafetyNoticePanel />

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="size-3.5 text-muted" />
              <p className="label">Left vs right</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Side-specific restrictions exist because a post-surgical left arm does not imply an equal right side.
              Bilateral movements respect both: the stricter restriction wins.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
