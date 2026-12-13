"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/display";
import { completeOnboardingAction, type OnboardingInput } from "@/app/actions/auth";
import { CLINICAL_SYMPTOMS } from "@/lib/medical";
import { mifflinStJeor, waterTargetMl } from "@/lib/nutrition";
import { cn } from "@/lib/utils";

type EquipmentDraft = OnboardingInput["equipment"][number];
type MedStatus = "pending" | "requested" | "cleared" | "restricted";

type Defaults = Omit<
  OnboardingInput,
  "equipment" | "clearanceRequested" | "clearanceStatus" | "approvedMovements" | "attest"
>;

const STEPS = ["Profile", "Equipment", "Medical", "Targets"] as const;
const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
const EQUIPMENT_CATEGORIES = [
  ["dumbbells", "Dumbbells"],
  ["resistance_band", "Resistance bands"],
  ["bench", "Bench / chair / step"],
  ["kettlebell", "Kettlebell"],
  ["barbell", "Barbell & plates"],
  ["machine", "Machine / cable"],
  ["bodyweight", "Bodyweight only"],
  ["other", "Other"],
] as const;
const MOVEMENT_OPTIONS = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Abdominals", "Core"];

export function OnboardingWizard({
  name,
  defaults,
  initialEquipment,
}: {
  name: string;
  defaults: Defaults;
  initialEquipment: EquipmentDraft[];
}) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [profile, setProfile] = React.useState<Defaults>({
    ...defaults,
    availableDays: defaults.availableDays.length ? defaults.availableDays : [1, 3, 5, 6],
  });
  const [equipment, setEquipment] = React.useState<EquipmentDraft[]>(
    initialEquipment.length
      ? initialEquipment
      : [
          { name: "Dumbbells, 12 lb pair", category: "dumbbells", confirmed: true, notes: "One pair, 12 lb (5.4 kg) each." },
          { name: "Resistance bands", category: "resistance_band", confirmed: false, notes: "Resistance levels to be identified." },
        ],
  );
  const [draft, setDraft] = React.useState<EquipmentDraft>({ name: "", category: "other", confirmed: false, notes: "" });

  const [medical, setMedical] = React.useState({
    clearanceStatus: "pending" as MedStatus,
    clinicianName: "",
    approvedMovements: [] as string[],
    loadRestriction: "",
    romRestriction: "",
    rehabGuidance: "",
    attest: false,
  });

  const totals = React.useMemo(() => {
    const bmr = mifflinStJeor({
      sex: profile.sex,
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
    });
    return { bmr, water: waterTargetMl(profile.weightKg) };
  }, [profile]);

  function update<K extends keyof Defaults>(key: K, value: Defaults[K]) {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }

  function toggleDay(day: number) {
    setProfile((prev) => {
      const has = prev.availableDays.includes(day);
      return { ...prev, availableDays: has ? prev.availableDays.filter((d) => d !== day) : [...prev.availableDays, day].sort() };
    });
  }

  function toggleMovement(category: string) {
    setMedical((prev) => ({
      ...prev,
      approvedMovements: prev.approvedMovements.includes(category)
        ? prev.approvedMovements.filter((c) => c !== category)
        : [...prev.approvedMovements, category],
    }));
  }

  function next() {
    setError(null);
    if (step === 0) {
      if (profile.availableDays.length < 2) {
        setError("Choose at least two available training days.");
        return;
      }
      if (!Number.isFinite(profile.age) || !Number.isFinite(profile.heightCm) || !Number.isFinite(profile.weightKg)) {
        setError("Age, height and weight are required.");
        return;
      }
    }
    if (step === 2) {
      if (medical.clearanceStatus !== "pending") {
        if (!medical.clinicianName.trim()) {
          setError("Record the clinician who provided clearance.");
          return;
        }
        if (medical.approvedMovements.length === 0) {
          setError("Select at least one approved movement category, or keep the status as pending.");
          return;
        }
        if (!medical.attest) {
          setError("Confirm that this reflects your clinician's written advice.");
          return;
        }
      }
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  async function finish() {
    setSaving(true);
    setError(null);
    const payload: OnboardingInput = {
      ...profile,
      equipment: equipment.filter((e) => e.name.trim().length > 0),
      clearanceRequested: medical.clearanceStatus !== "pending",
      clinicianName: medical.clinicianName || undefined,
      clearanceStatus:
        medical.clearanceStatus === "pending" || medical.clearanceStatus === "requested"
          ? "pending"
          : medical.clearanceStatus,
      approvedMovements:
        medical.clearanceStatus === "pending" || medical.clearanceStatus === "requested"
          ? []
          : medical.approvedMovements,
      loadRestriction: medical.loadRestriction || undefined,
      romRestriction: medical.romRestriction || undefined,
      rehabGuidance: medical.rehabGuidance || undefined,
      attest: medical.attest,
    };
    const result = await completeOnboardingAction(payload);
    if ("error" in result && result.error) {
      setError(result.error);
      setSaving(false);
      return;
    }
    toast.success("Profile saved. Your 12-week program is ready.");
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold sm:text-4xl">Build your training profile, {name.split(" ")[0]}.</h1>
        <p className="text-xs text-muted-2">Setup, step {step + 1} of {STEPS.length}</p>
        <p className="max-w-2xl text-sm leading-relaxed text-muted">
          This takes about three minutes. Medical questions are not optional guesses: the app keeps upper-body
          loading locked until you record your clinician&apos;s actual limits.
        </p>
        <ol className="mt-2 flex flex-wrap gap-2" aria-label="Onboarding progress">
          {STEPS.map((label, index) => (
            <li key={label}>
              <span
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium",
                  index === step
                    ? "border-accent/50 bg-accent-soft text-accent"
                    : index < step
                      ? "border-line bg-surface-2 text-foreground"
                      : "border-line bg-transparent text-muted-2",
                )}
              >
                {index < step ? <Check className="size-3" /> : <span className="numeric">{index + 1}</span>}
                {label}
              </span>
            </li>
          ))}
        </ol>
      </header>

      <div className="rounded-card border border-line bg-surface p-5 sm:p-6">
        {step === 0 ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Age" htmlFor="age">
              <Input id="age" type="number" min={16} max={90} value={profile.age} onChange={(e) => update("age", Number(e.target.value))} />
            </Field>
            <Field label="Sex" htmlFor="sex" hint="Used only for energy estimates.">
              <Select id="sex" value={profile.sex} onChange={(e) => update("sex", e.target.value as Defaults["sex"])}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other / prefer not to say</option>
              </Select>
            </Field>
            <Field label="Height (cm)" htmlFor="height">
              <Input id="height" type="number" min={120} max={230} value={profile.heightCm} onChange={(e) => update("heightCm", Number(e.target.value))} />
            </Field>
            <Field label="Current weight (kg)" htmlFor="weight" hint="This is stored as your starting measurement.">
              <Input id="weight" type="number" step="0.1" min={35} max={250} value={profile.weightKg} onChange={(e) => update("weightKg", Number(e.target.value))} />
            </Field>
            <Field label="Typical daily steps" htmlFor="steps" hint="A baseline, not a target to be raised immediately.">
              <Input id="steps" type="number" min={0} max={50000} step={100} value={profile.dailySteps} onChange={(e) => update("dailySteps", Number(e.target.value))} />
            </Field>
            <Field label="Training experience" htmlFor="experience">
              <Select id="experience" value={profile.experience} onChange={(e) => update("experience", e.target.value as Defaults["experience"])}>
                <option value="beginner">Beginner (under 1 year)</option>
                <option value="returning">Returning after a break</option>
                <option value="experienced_recreational">Experienced recreational trainee</option>
                <option value="advanced">Advanced (5+ consistent years)</option>
              </Select>
            </Field>
            <Field label="Primary goal" htmlFor="goal" className="sm:col-span-2">
              <Select id="goal" value={profile.goal} onChange={(e) => update("goal", e.target.value as Defaults["goal"])}>
                <option value="build_muscle_balanced">Build muscle and a balanced physique</option>
                <option value="recomposition">Recomposition (muscle up, waist down slowly)</option>
                <option value="fat_loss_muscle_retention">Fat loss while keeping muscle</option>
                <option value="strength">Strength emphasis</option>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <p className="mb-2 text-xs font-medium text-muted">Available training days</p>
              <div className="flex flex-wrap gap-2">
                {DAY_LABELS.map((label, index) => {
                  const day = index + 1;
                  const active = profile.availableDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDay(day)}
                      className={cn(
                        "size-11 rounded-md border text-sm font-semibold transition-colors",
                        active
                          ? "border-accent bg-accent text-accent-foreground"
                          : "border-line-strong bg-elevated text-muted hover:text-foreground",
                      )}
                    >
                      {label}
                      <span className="sr-only">Day {day}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-2">
                The template proposes Monday, Wednesday, Friday and Saturday. The coach logic adjusts around
                clearance, recovery and equipment.
              </p>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-base font-semibold">What do you actually have?</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Only mark an item confirmed when you have checked it yourself. Unconfirmed items stay flagged in the
                equipment manager and are never assumed to be a weighted vest, medicine ball or ankle weights.
              </p>
            </div>
            <ul className="flex flex-col gap-2">
              {equipment.map((item, index) => (
                <li key={`${item.name}-${index}`} className="rounded-md border border-line bg-elevated p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_170px_auto_auto] sm:items-center">
                    <Input
                      aria-label={`Equipment ${index + 1} name`}
                      value={item.name}
                      onChange={(e) =>
                        setEquipment((prev) => prev.map((row, i) => (i === index ? { ...row, name: e.target.value } : row)))
                      }
                      placeholder="Equipment name"
                    />
                    <Select
                      aria-label={`Equipment ${index + 1} category`}
                      value={item.category}
                      onChange={(e) =>
                        setEquipment((prev) => prev.map((row, i) => (i === index ? { ...row, category: e.target.value } : row)))
                      }
                    >
                      {EQUIPMENT_CATEGORIES.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </Select>
                    <label className="flex items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--accent)]"
                        checked={item.confirmed}
                        onChange={(e) =>
                          setEquipment((prev) => prev.map((row, i) => (i === index ? { ...row, confirmed: e.target.checked } : row)))
                        }
                      />
                      Confirmed
                    </label>
                    <Button variant="ghost" size="icon" aria-label={`Remove ${item.name}`} onClick={() => setEquipment((prev) => prev.filter((_, i) => i !== index))}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <Input
                    aria-label={`Equipment ${index + 1} notes`}
                    className="mt-2 h-9 text-xs"
                    value={item.notes ?? ""}
                    onChange={(e) =>
                      setEquipment((prev) => prev.map((row, i) => (i === index ? { ...row, notes: e.target.value } : row)))
                    }
                    placeholder="Weight, resistance level, or what still needs identifying"
                  />
                </li>
              ))}
            </ul>
            <div className="rounded-md border border-dashed border-line-strong p-3">
              <p className="mb-2 text-xs font-medium text-muted">Add equipment</p>
              <div className="grid gap-2 sm:grid-cols-[1fr_170px_auto]">
                <Input aria-label="New equipment name" placeholder="e.g. Grey plate, 5 kg" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                <Select aria-label="New equipment category" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                  {EQUIPMENT_CATEGORIES.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </Select>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (!draft.name.trim()) return;
                    setEquipment((prev) => [...prev, { ...draft, name: draft.name.trim() }]);
                    setDraft({ name: "", category: "other", confirmed: false, notes: "" });
                  }}
                >
                  <Plus className="size-4" /> Add
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-2">
              You can add photos, quantities and resistance levels later in the Equipment section.
            </p>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-4">
            <Alert tone="medical" title="Medical clearance is a gate, not a checkbox">
              <AlertDescription>
                Upper-body resistance exercises stay locked until a clinician has explicitly approved them. Pain-free
                movement alone does not count. Nothing here can be unlocked by dismissing a warning.
              </AlertDescription>
            </Alert>
            <Field label="Clearance status" htmlFor="clearance">
              <Select
                id="clearance"
                value={medical.clearanceStatus}
                onChange={(e) => setMedical({ ...medical, clearanceStatus: e.target.value as MedStatus })}
              >
                <option value="pending">Not yet confirmed, keep upper body locked</option>
                <option value="requested">I have asked my clinician and am waiting</option>
                <option value="restricted">Cleared with restrictions</option>
                <option value="cleared">Fully cleared for resistance training</option>
              </Select>
            </Field>
            {medical.clearanceStatus === "requested" ? (
              <p className="text-xs text-muted-2">Status will be saved as pending; the request is for your own tracking only.</p>
            ) : null}
            {medical.clearanceStatus !== "pending" && medical.clearanceStatus !== "requested" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Clinician name / role" htmlFor="clinician">
                  <Input id="clinician" value={medical.clinicianName} onChange={(e) => setMedical({ ...medical, clinicianName: e.target.value })} placeholder="e.g. Dr A. Smith, physiotherapist" />
                </Field>
                <Field label="Loading restriction" htmlFor="load">
                  <Input id="load" value={medical.loadRestriction} onChange={(e) => setMedical({ ...medical, loadRestriction: e.target.value })} placeholder="e.g. max 5 kg per arm until review" />
                </Field>
                <Field label="Range-of-motion restriction" htmlFor="rom">
                  <Input id="rom" value={medical.romRestriction} onChange={(e) => setMedical({ ...medical, romRestriction: e.target.value })} placeholder="e.g. no overhead pressing above ear level" />
                </Field>
                <Field label="Rehabilitation guidance" htmlFor="rehab">
                  <Input id="rehab" value={medical.rehabGuidance} onChange={(e) => setMedical({ ...medical, rehabGuidance: e.target.value })} placeholder="Exercises or cues from your physio" />
                </Field>
                <fieldset className="sm:col-span-2">
                  <legend className="mb-2 text-xs font-medium text-muted">Clinician-approved movement categories</legend>
                  <div className="flex flex-wrap gap-2">
                    {MOVEMENT_OPTIONS.map((option) => {
                      const active = medical.approvedMovements.includes(option);
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleMovement(option)}
                          className={cn(
                            "rounded-full border px-3 py-2 text-xs font-medium transition-colors",
                            active ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-muted",
                          )}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-muted-2">Select only what your clinician has approved in writing.</p>
                </fieldset>
                <label className="flex items-start gap-3 rounded-md border border-line bg-elevated p-3 sm:col-span-2">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" checked={medical.attest} onChange={(e) => setMedical({ ...medical, attest: e.target.checked })} />
                  <span className="text-xs leading-relaxed text-muted">
                    I confirm this reflects my clinician&apos;s actual advice, including approved movements, loading
                    and range-of-motion limits. I understand this app cannot clear me and that I can withdraw this at
                    any time.
                  </span>
                </label>
                {medical.clearanceStatus === "cleared" ? (
                  <p className="text-xs leading-relaxed text-warn sm:col-span-2">
                    Selecting &quot;fully cleared&quot; removes the upper-body gate. Only do this with a real clinical
                    sign-off, not because movement feels pain-free today.
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="rounded-md border border-line bg-elevated p-3.5">
              <p className="text-xs font-medium text-muted">Stop and seek advice for</p>
              <ul className="mt-2 grid gap-1 text-xs text-muted sm:grid-cols-2">
                {CLINICAL_SYMPTOMS.map((symptom) => (
                  <li key={symptom}>· {symptom}</li>
                ))}
              </ul>
            </div>
            <Field label="Anything else the app should know?" htmlFor="medical-notes">
              <Textarea id="medical-notes" value={medical.rehabGuidance} onChange={(e) => setMedical({ ...medical, rehabGuidance: e.target.value })} placeholder="Optional: surgical date, current symptoms, clinician advice." />
            </Field>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Protein minimum (g/day)" htmlFor="protein-min">
                <Input id="protein-min" type="number" min={80} max={300} value={profile.proteinMinG} onChange={(e) => update("proteinMinG", Number(e.target.value))} />
              </Field>
              <Field label="Protein maximum (g/day)" htmlFor="protein-max">
                <Input id="protein-max" type="number" min={80} max={320} value={profile.proteinMaxG} onChange={(e) => update("proteinMaxG", Number(e.target.value))} />
              </Field>
              <Field label="Calorie target" htmlFor="calories" hint={`Mifflin-St Jeor BMR estimate: ${totals.bmr} kcal. Targets are yours to set.`}>
                <Input id="calories" type="number" min={1200} max={6000} step={50} value={profile.calorieTarget} onChange={(e) => update("calorieTarget", Number(e.target.value))} />
              </Field>
              <Field label="Water target (ml)" htmlFor="water" hint={`Suggested from body weight: ${totals.water} ml`}>
                <Input id="water" type="number" value={totals.water} readOnly disabled />
              </Field>
            </div>
            <Alert tone="info">
              <AlertDescription>
                The app will not place you in an aggressive deficit. If your calorie target falls more than 15% below
                your estimated maintenance, Nutrition will flag it rather than encourage it.
              </AlertDescription>
            </Alert>
            <div className="rounded-md border border-line bg-elevated p-4">
              <p className="text-xs font-medium text-muted">Review</p>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between gap-3 border-b border-line/70 pb-1.5">
                  <dt className="text-muted">Training days</dt>
                  <dd className="numeric">{profile.availableDays.join(", ")}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-line/70 pb-1.5">
                  <dt className="text-muted">Equipment items</dt>
                  <dd className="numeric">{equipment.length}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-line/70 pb-1.5">
                  <dt className="text-muted">Medical status</dt>
                  <dd>{medical.clearanceStatus === "cleared" ? "Cleared" : medical.clearanceStatus === "restricted" ? "Restricted" : "Pending"}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-line/70 pb-1.5">
                  <dt className="text-muted">Starting weight</dt>
                  <dd className="numeric">{profile.weightKg} kg</dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="neutral">12-week program</Badge>
                <Badge tone="neutral">3 phases</Badge>
                <Badge tone="accent">Evidence-based standard mode</Badge>
              </div>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="mt-4">
            <Alert tone="bad">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || saving}>
          <ArrowLeft className="size-4" /> Back
        </Button>
        <div className="flex items-center gap-2">
          {step === 1 ? (
            <Button variant="ghost" onClick={() => setStep(2)} disabled={saving}>
              Skip for now
            </Button>
          ) : null}
          {step < STEPS.length - 1 ? (
            <Button onClick={next}>
              Continue <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button onClick={finish} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {saving ? "Saving…" : "Finish setup"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
