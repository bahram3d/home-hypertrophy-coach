"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Loader2, Moon, Save, Sun } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/display";
import { TRAINING_MODES } from "@/content/philosophy";
import { changePasswordAction, updateProfileAction, updateTrainingModeAction } from "@/app/actions/settings";
import { GOALS, EXPERIENCE_LEVELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type ProfileDefaults = {
  name: string;
  age: number;
  sex: string;
  heightCm: number;
  startingWeightKg: number;
  dailyStepBaseline: number;
  experience: string;
  goal: string;
  unitSystem: string;
  availableDays: number[];
  trainingMode: string;
};

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

export function ProfileForm({ defaults }: { defaults: ProfileDefaults }) {
  const router = useRouter();
  const [days, setDays] = React.useState<number[]>(defaults.availableDays);
  const [units, setUnits] = React.useState(defaults.unitSystem);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <SectionHeading title="Profile" description="Used for energy estimates, scheduling and unit display. Your medical record is separate." />
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const formData = new FormData(event.currentTarget);
            formData.delete("availableDays");
            days.forEach((day) => formData.append("availableDays", String(day)));
            const result = await updateProfileAction(formData);
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not save the profile.");
              return;
            }
            toast.success("Profile updated.");
            router.refresh();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="profile-name">
              <Input id="profile-name" name="name" defaultValue={defaults.name} required />
            </Field>
            <Field label="Age" htmlFor="profile-age">
              <Input id="profile-age" name="age" type="number" min={16} max={90} defaultValue={defaults.age} required />
            </Field>
            <Field label="Sex" htmlFor="profile-sex" hint="Used only for BMR estimation.">
              <Select id="profile-sex" name="sex" defaultValue={defaults.sex}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other / prefer not to say</option>
              </Select>
            </Field>
            <Field label="Height (cm)" htmlFor="profile-height">
              <Input id="profile-height" name="heightCm" type="number" min={120} max={230} step="0.5" defaultValue={defaults.heightCm} required />
            </Field>
            <Field label="Starting weight (kg)" htmlFor="profile-weight" hint="Current weight belongs in Progress measurements.">
              <Input id="profile-weight" name="startingWeightKg" type="number" min={35} max={250} step="0.1" defaultValue={defaults.startingWeightKg} required />
            </Field>
            <Field label="Typical daily steps" htmlFor="profile-steps">
              <Input id="profile-steps" name="dailyStepBaseline" type="number" min={0} max={40000} step={100} defaultValue={defaults.dailyStepBaseline} required />
            </Field>
            <Field label="Training experience" htmlFor="profile-experience">
              <Select id="profile-experience" name="experience" defaultValue={defaults.experience}>
                {EXPERIENCE_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>{level.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Goal" htmlFor="profile-goal">
              <Select id="profile-goal" name="goal" defaultValue={defaults.goal}>
                {GOALS.map((goal) => (
                  <option key={goal.value} value={goal.value}>{goal.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Units" htmlFor="profile-units">
              <Select id="profile-units" name="unitSystem" value={units} onChange={(event) => setUnits(event.target.value)}>
                <option value="metric">Metric (kg, cm)</option>
                <option value="imperial">Imperial (lb, in)</option>
              </Select>
            </Field>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-muted">Available training days</p>
            <div className="flex flex-wrap gap-2">
              {DAY_LABELS.map((label, index) => {
                const day = index + 1;
                const active = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Day ${day}`}
                    onClick={() => setDays((prev) => (prev.includes(day) ? prev.filter((value) => value !== day) : [...prev, day].sort()))}
                    className={cn(
                      "size-11 rounded-md border text-sm font-semibold transition-colors",
                      active ? "border-accent bg-accent text-accent-foreground" : "border-line-strong bg-elevated text-muted",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Save className="size-4" />} Save profile
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function TrainingModeForm({ current }: { current: string }) {
  const router = useRouter();
  const [mode, setMode] = React.useState(current);
  const [saving, setSaving] = React.useState(false);
  const selected = TRAINING_MODES.find((item) => item.key === mode) ?? TRAINING_MODES[0];

  return (
    <Card>
      <CardHeader>
        <SectionHeading title="Training mode" description="A framing choice, not a new prescription. The standard mode remains the default for programming." />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          {TRAINING_MODES.map((item) => (
            <label
              key={item.key}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-md border p-3",
                mode === item.key ? "border-accent/50 bg-accent-soft" : "border-line bg-elevated",
              )}
            >
              <input
                type="radio"
                name="trainingModeChoice"
                value={item.key}
                checked={mode === item.key}
                onChange={() => setMode(item.key)}
                className="mt-1 size-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-foreground">{item.name}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{item.tagline}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="rounded-md border border-line bg-surface p-3">
          <p className="text-[11px] text-muted-2">Volume in this mode</p>
          <p className="mt-0.5 text-xs text-muted">{selected.volume}</p>
        </div>
        <div className="flex justify-end">
          <Button
            variant="secondary"
            disabled={saving || mode === current}
            onClick={async () => {
              setSaving(true);
              const formData = new FormData();
              formData.set("trainingMode", mode);
              const result = await updateTrainingModeAction(formData);
              setSaving(false);
              if (!result.ok) toast.error(result.error ?? "Could not update.");
              else {
                toast.success(result.message ?? "Updated.");
                router.refresh();
              }
            }}
          >
            {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null} Apply mode
          </Button>
        </div>
        <p className="text-[11px] leading-relaxed text-muted-2">
          Advanced techniques are never enabled by a mode change. That requires clearance plus your explicit opt-in in
          Medical &amp; Safety.
        </p>
      </CardContent>
    </Card>
  );
}

export function ThemeChooser() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const current = mounted ? resolvedTheme : "dark";

  return (
    <Card>
      <CardHeader>
        <SectionHeading title="Appearance" description="Applies to this device immediately." />
      </CardHeader>
      <CardContent>
        <div className="flex gap-2">
          <Button variant={current === "dark" ? "primary" : "secondary"} onClick={() => setTheme("dark")}>
            <Moon className="size-4" /> Dark
          </Button>
          <Button variant={current === "light" ? "primary" : "secondary"} onClick={() => setTheme("light")}>
            <Sun className="size-4" /> Light
          </Button>
        </div>
        <p className="mt-2 text-[11px] text-muted-2">
          The interface is designed dark-first. Light mode uses a warm paper palette with the same contrast targets.
        </p>
      </CardContent>
    </Card>
  );
}

export function PasswordForm() {
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  return (
    <Card>
      <CardHeader>
        <SectionHeading title="Password" description="Changing it signs out every other session." />
      </CardHeader>
      <CardContent>
        <form
          ref={formRef}
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const result = await changePasswordAction(new FormData(event.currentTarget));
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not change the password.");
              return;
            }
            toast.success(result.message ?? "Password changed.");
            formRef.current?.reset();
          }}
        >
          <Field label="Current password" htmlFor="current-password">
            <Input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="New password" htmlFor="new-password" hint="At least 10 characters.">
              <Input id="new-password" name="newPassword" type="password" autoComplete="new-password" minLength={10} required />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm-password">
              <Input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} required />
            </Field>
          </div>
          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end">
            <Button type="submit" variant="secondary" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null} Change password
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
