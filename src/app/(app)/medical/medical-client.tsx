"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Lock, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  deleteRestrictionAction,
  saveClearanceAction,
  saveRestrictionAction,
  setAdvancedTechniquesAction,
} from "@/app/actions/medical";
import {
  EXERCISE_CATEGORIES,
  RESTRICTION_REGIONS,
  RESTRICTION_TYPES,
  SIDES,
} from "@/lib/constants";
import { CLINICAL_SYMPTOMS } from "@/lib/medical";
import { cn, titleCase } from "@/lib/utils";

export type ClearanceView = {
  status: string;
  clinicianName: string | null;
  clinicianType: string | null;
  approvedAt: string | null;
  approvedMovements: string[];
  loadRestriction: string;
  romRestriction: string;
  otherLimitations: string;
  rehabGuidance: string;
  confirmedByUser: boolean;
  confirmedAt: string | null;
  updatedAt: string;
};

export type RestrictionView = {
  id: string;
  side: string;
  region: string;
  restrictionType: string;
  status: string;
  maxLoadKg: number | null;
  romLimit: string | null;
  guidance: string | null;
  avoidFailure: boolean;
  avoidAdvancedTechniques: boolean;
  exerciseSlugs: string[];
  createdAt: string;
};

export type ExerciseOption = { slug: string; name: string; category: string };

export function ClearanceDialog({
  clearance,
  triggerLabel,
}: {
  clearance: ClearanceView | null;
  triggerLabel: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState(clearance?.status ?? "pending");
  const [approved, setApproved] = React.useState<string[]>(clearance?.approvedMovements ?? []);

  const needsDetails = status !== "pending";

  function toggle(value: string) {
    setApproved((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]));
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <ShieldCheck className="size-4" /> {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Medical clearance record</DialogTitle>
          <DialogDescription>
            This is a record of what your clinician has told you, not a self-assessment. The application cannot
            verify it, but it will enforce every limit you enter.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const formData = new FormData(event.currentTarget);
            formData.delete("approvedMovements");
            approved.forEach((value) => formData.append("approvedMovements", value));
            const result = await saveClearanceAction(formData);
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not save the clearance.");
              return;
            }
            toast.success(result.message ?? "Clearance saved.");
            setOpen(false);
            router.refresh();
          }}
        >
          <Field label="Clearance status" htmlFor="clearance-status">
            <Select id="clearance-status" name="status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="pending">Pending, keep upper-body loading locked</option>
              <option value="restricted">Cleared with restrictions</option>
              <option value="cleared">Cleared for the approved movements</option>
              <option value="declined">Not cleared</option>
            </Select>
          </Field>

          {needsDetails ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Clinician name" htmlFor="clinician-name">
                  <Input id="clinician-name" name="clinicianName" defaultValue={clearance?.clinicianName ?? ""} required />
                </Field>
                <Field label="Clinician role" htmlFor="clinician-type">
                  <Input id="clinician-type" name="clinicianType" defaultValue={clearance?.clinicianType ?? ""} placeholder="e.g. orthopaedic surgeon, physiotherapist" />
                </Field>
                <Field label="Date of clearance" htmlFor="approved-at">
                  <Input id="approved-at" name="approvedAt" type="date" defaultValue={clearance?.approvedAt ?? ""} />
                </Field>
                <Field label="Load restriction" htmlFor="load-restriction">
                  <Input id="load-restriction" name="loadRestriction" defaultValue={clearance?.loadRestriction ?? ""} placeholder="e.g. max 5 kg per arm" />
                </Field>
                <Field label="Range-of-motion restriction" htmlFor="rom-restriction">
                  <Input id="rom-restriction" name="romRestriction" defaultValue={clearance?.romRestriction ?? ""} placeholder="e.g. no overhead pressing" />
                </Field>
                <Field label="Other limitations" htmlFor="other-limits">
                  <Input id="other-limits" name="otherLimitations" defaultValue={clearance?.otherLimitations ?? ""} />
                </Field>
              </div>

              <fieldset>
                <legend className="mb-2 text-xs font-medium text-muted">Clinician-approved movements</legend>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={approved.includes("*")}
                    onClick={() => setApproved((prev) => (prev.includes("*") ? [] : ["*"]))}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[11px] font-medium",
                      approved.includes("*") ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-muted",
                    )}
                  >
                    All resistance movements
                  </button>
                  {EXERCISE_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={approved.includes(category)}
                      onClick={() => toggle(category)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-[11px] font-medium",
                        approved.includes(category) ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-muted",
                      )}
                    >
                      {category}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-muted-2">Select only categories your clinician has explicitly approved.</p>
              </fieldset>

              <Field label="Rehabilitation guidance" htmlFor="rehab-guidance">
                <Textarea id="rehab-guidance" name="rehabGuidance" className="min-h-16 text-xs" defaultValue={clearance?.rehabGuidance ?? ""} placeholder="Exercises, cues or progressions your clinician has prescribed." />
              </Field>

              <label className="flex items-start gap-3 rounded-md border border-accent/40 bg-accent-soft p-3">
                <input type="checkbox" name="attest" className="mt-0.5 size-4 accent-[var(--accent)]" required />
                <span className="text-[11px] leading-relaxed text-muted">
                  <span className="block font-medium text-foreground">I confirm this reflects my clinician&apos;s written advice</span>
                  It includes the approved movements, loading limits and range-of-motion limits. I understand that
                  pain-free movement is not clearance and that this record can be withdrawn.
                </span>
              </label>
            </>
          ) : (
            <>
              <Alert tone="medical">
                <AlertDescription>
                  Pending status keeps all upper-body resistance loading locked. Lower-body work remains available
                  with failure training disabled.
                </AlertDescription>
              </Alert>
              <Field label="Rehabilitation guidance (optional)" htmlFor="rehab-guidance-pending">
                <Textarea id="rehab-guidance-pending" name="rehabGuidance" className="min-h-16 text-xs" defaultValue={clearance?.rehabGuidance ?? ""} placeholder="Current rehab exercises or clinician instructions." />
              </Field>
            </>
          )}

          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null} Save clearance record
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RestrictionDialog({
  restriction,
  exercises,
  trigger,
}: {
  restriction?: RestrictionView;
  exercises: ExerciseOption[];
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [side, setSide] = React.useState(restriction?.side ?? "left");
  const [type, setType] = React.useState(restriction?.restrictionType ?? "load_limit");
  const [status, setStatus] = React.useState(restriction?.status ?? "active");
  const [selected, setSelected] = React.useState<string[]>(restriction?.exerciseSlugs ?? []);
  const [search, setSearch] = React.useState("");

  const grouped = React.useMemo(() => {
    const map = new Map<string, ExerciseOption[]>();
    for (const option of exercises) {
      if (search && !option.name.toLowerCase().includes(search.toLowerCase())) continue;
      const list = map.get(option.category) ?? [];
      list.push(option);
      map.set(option.category, list);
    }
    return Array.from(map.entries());
  }, [exercises, search]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{restriction ? "Edit restriction" : "Add a restriction"}</DialogTitle>
          <DialogDescription>
            Restrictions can apply to the left and right sides separately. Leaving exercises blank applies the rule
            to the whole region.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const formData = new FormData(event.currentTarget);
            formData.delete("exerciseSlugs");
            selected.forEach((slug) => formData.append("exerciseSlugs", slug));
            if (restriction) formData.set("id", restriction.id);
            const result = await saveRestrictionAction(formData);
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not save the restriction.");
              return;
            }
            toast.success(result.message ?? "Restriction saved.");
            setOpen(false);
            router.refresh();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Side" htmlFor="restriction-side">
              <Select id="restriction-side" name="side" value={side} onChange={(event) => setSide(event.target.value)}>
                {SIDES.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Region" htmlFor="restriction-region">
              <Select id="restriction-region" name="region" defaultValue={restriction?.region ?? "upper_limb"}>
                {RESTRICTION_REGIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Restriction type" htmlFor="restriction-type">
              <Select id="restriction-type" name="restrictionType" value={type} onChange={(event) => setType(event.target.value)}>
                {RESTRICTION_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Status" htmlFor="restriction-status">
              <Select id="restriction-status" name="status" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="active">Active</option>
                <option value="resolved">Resolved</option>
              </Select>
            </Field>
            {type === "load_limit" ? (
              <Field label="Maximum load per side (kg)" htmlFor="restriction-max-load">
                <Input id="restriction-max-load" name="maxLoadKg" type="number" min={0} max={500} step="0.5" defaultValue={restriction?.maxLoadKg ?? ""} />
              </Field>
            ) : null}
            <Field label="Range-of-motion limit" htmlFor="restriction-rom">
              <Input id="restriction-rom" name="romLimit" defaultValue={restriction?.romLimit ?? ""} placeholder="e.g. stop at 90° shoulder flexion" />
            </Field>
          </div>

          <Field label="Guidance" htmlFor="restriction-guidance">
            <Textarea id="restriction-guidance" name="guidance" className="min-h-16 text-xs" defaultValue={restriction?.guidance ?? ""} placeholder="What should the app enforce, and what did your clinician explain?" />
          </Field>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex items-start gap-2 rounded-md border border-line bg-elevated p-2.5 text-[11px] text-muted">
              <input type="checkbox" name="avoidFailure" defaultChecked={restriction?.avoidFailure ?? true} className="mt-0.5 size-4 accent-[var(--accent)]" />
              No failure training, forced reps or negatives
            </label>
            <label className="flex items-start gap-2 rounded-md border border-line bg-elevated p-2.5 text-[11px] text-muted">
              <input type="checkbox" name="avoidAdvancedTechniques" defaultChecked={restriction?.avoidAdvancedTechniques ?? true} className="mt-0.5 size-4 accent-[var(--accent)]" />
              Prohibit advanced intensity techniques
            </label>
          </div>

          <div className="rounded-md border border-line bg-elevated p-3">
            <p className="text-xs font-semibold text-foreground">Specific exercises (optional)</p>
            <p className="mt-0.5 text-[11px] text-muted-2">Leave empty to apply the restriction to the entire region.</p>
            <Input className="mt-2 h-9 text-xs" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter exercises" aria-label="Filter restricted exercises" />
            <div className="mt-2 max-h-48 overflow-y-auto pr-1">
              {grouped.map(([category, options]) => (
                <details key={category} className="mb-1 rounded border border-line bg-surface/60" open={Boolean(search)}>
                  <summary className="cursor-pointer px-2 py-1.5 text-[11px] font-medium text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                    {category} ({options.length})
                  </summary>
                  <ul className="px-2 pb-2">
                    {options.map((option) => (
                      <li key={option.slug}>
                        <label className="flex cursor-pointer items-center gap-2 py-0.5 text-xs text-muted">
                          <input
                            type="checkbox"
                            checked={selected.includes(option.slug)}
                            onChange={(event) =>
                              setSelected((prev) =>
                                event.target.checked ? [...prev, option.slug] : prev.filter((slug) => slug !== option.slug),
                              )
                            }
                            className="size-3.5 accent-[var(--accent)]"
                          />
                          {option.name}
                        </label>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-accent">{selected.length} exercise{selected.length === 1 ? "" : "s"} specifically restricted</p>
          </div>

          {status === "resolved" ? (
            <Alert tone="warn">
              <AlertDescription>
                Resolving a restriction only works when a clearance record already exists. It cannot be used to bypass
                the pending-clearance gate.
              </AlertDescription>
            </Alert>
          ) : null}
          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null} Save restriction
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RestrictionCard({
  restriction,
  exercises,
}: {
  restriction: RestrictionView;
  exercises: ExerciseOption[];
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const names = restriction.exerciseSlugs
    .map((slug) => exercises.find((exercise) => exercise.slug === slug)?.name)
    .filter(Boolean);

  return (
    <div className="rounded-md border border-line bg-elevated p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={restriction.status === "active" ? "warn" : "neutral"}>{restriction.status}</Badge>
          <Badge tone="outline">{titleCase(restriction.side)}</Badge>
          <Badge tone="outline">{titleCase(restriction.region)}</Badge>
          <Badge tone="neutral">{titleCase(restriction.restrictionType)}</Badge>
          {restriction.maxLoadKg != null ? <Badge tone="data">max {restriction.maxLoadKg} kg</Badge> : null}
        </div>
        <div className="flex items-center gap-1">
          <RestrictionDialog
            restriction={restriction}
            exercises={exercises}
            trigger={<Button variant="ghost" size="iconSm" aria-label="Edit restriction"><Pencil className="size-3.5" /></Button>}
          />
          <Button
            variant="ghost"
            size="iconSm"
            aria-label="Delete restriction"
            disabled={pending}
            onClick={async () => {
              if (!window.confirm("Delete this restriction?")) return;
              setPending(true);
              const result = await deleteRestrictionAction(restriction.id);
              setPending(false);
              if (!result.ok) toast.error(result.error ?? "Could not delete.");
              else {
                toast.success("Restriction deleted.");
                router.refresh();
              }
            }}
          >
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
          </Button>
        </div>
      </div>
      {restriction.guidance ? <p className="mt-2 text-[11px] leading-relaxed text-muted">{restriction.guidance}</p> : null}
      {restriction.romLimit ? <p className="mt-1 text-[11px] text-muted-2">ROM: {restriction.romLimit}</p> : null}
      <p className="mt-1 text-[11px] text-muted-2">
        {names.length > 0 ? `Applies to ${names.slice(0, 4).join(", ")}${names.length > 4 ? ` +${names.length - 4} more` : ""}.` : "Applies to the whole region."}
        {restriction.avoidFailure ? " Failure training disabled." : ""}
      </p>
      {restriction.status === "active" ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 px-0 text-[11px]"
          onClick={async () => {
            setPending(true);
            const formData = new FormData();
            formData.set("id", restriction.id);
            formData.set("side", restriction.side);
            formData.set("region", restriction.region);
            formData.set("restrictionType", restriction.restrictionType);
            formData.set("status", "resolved");
            formData.set("avoidFailure", String(restriction.avoidFailure));
            formData.set("avoidAdvancedTechniques", String(restriction.avoidAdvancedTechniques));
            if (restriction.maxLoadKg != null) formData.set("maxLoadKg", String(restriction.maxLoadKg));
            restriction.exerciseSlugs.forEach((slug) => formData.append("exerciseSlugs", slug));
            const result = await saveRestrictionAction(formData);
            setPending(false);
            if (!result.ok) toast.error(result.error ?? "Could not resolve.");
            else {
              toast.success("Restriction resolved.");
              router.refresh();
            }
          }}
        >
          Mark resolved
        </Button>
      ) : null}
    </div>
  );
}

export function AdvancedTechniquesToggle({
  enabled,
  allowed,
  reason,
}: {
  enabled: boolean;
  allowed: boolean;
  reason: string;
}) {
  const router = useRouter();
  const [checked, setChecked] = React.useState(enabled);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">Allow advanced intensity techniques</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{reason}</p>
        </div>
        <Switch
          checked={checked}
          disabled={!allowed || pending}
          aria-label="Allow advanced intensity techniques"
          onCheckedChange={async (next) => {
            setPending(true);
            setError(null);
            const result = await setAdvancedTechniquesAction(next);
            setPending(false);
            if (!result.ok) {
              setError(result.error ?? "Could not update.");
              return;
            }
            setChecked(next);
            toast.success(result.message ?? "Updated.");
            router.refresh();
          }}
        />
      </div>
      {!allowed ? (
        <p className="flex items-center gap-1.5 text-[11px] text-warn">
          <Lock className="size-3" /> Locked until full clearance is recorded and no restriction prohibits it.
        </p>
      ) : null}
      {error ? <p className="text-xs text-bad">{error}</p> : null}
    </div>
  );
}

export function SafetyNoticePanel() {
  return (
    <Card className="border-accent/30">
      <CardHeader>
        <SectionHeading title="Safety notice" description="Read this before recording any clearance." />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-xs leading-relaxed text-muted">
          Home Hypertrophy Coach is a personal training log and education tool, not a medical or rehabilitation
          service. It cannot assess your shoulder, clear you for loading, or diagnose pain. Clearance and restrictions
          must come from your own clinician.
        </p>
        <div className="rounded-md border border-line bg-elevated p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <AlertTriangle className="size-3.5 text-warn" /> Stop the affected exercise and seek clinical guidance for
          </p>
          <ul className="mt-2 grid gap-1 text-[11px] leading-relaxed text-muted sm:grid-cols-2">
            {CLINICAL_SYMPTOMS.map((symptom) => (
              <li key={symptom}>· {symptom}</li>
            ))}
          </ul>
        </div>
        <p className="text-[11px] leading-relaxed text-muted-2">
          Pain-free movement is not clearance. Dismissing a warning never makes an exercise available, and no advanced
          technique is activated automatically.
        </p>
      </CardContent>
    </Card>
  );
}
