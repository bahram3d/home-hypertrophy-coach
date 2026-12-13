"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState, SectionHeading } from "@/components/ui/display";
import { CompletionBars, MultiTrendChart, TrendChart } from "@/components/charts";
import { deleteMeasurementAction, deletePhotoAction, saveMeasurementAction, uploadPhotoAction } from "@/app/actions/progress";
import { formatDay, formatDayShort } from "@/lib/dates";
import { displayLength, displayWeight, formatLength, formatWeight, lengthUnit, toCm, toKg, weightUnit, type UnitSystem } from "@/lib/units";

export type MeasurementRow = {
  id: string;
  date: string; // day key
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  shouldersCm: number | null;
  leftArmCm: number | null;
  rightArmCm: number | null;
  thighCm: number | null;
  calfCm: number | null;
  notes: string | null;
};

function formatInput(value: number | null, convert: (value: number) => number | null) {
  if (value == null) return "";
  const converted = convert(value);
  return converted == null ? "" : String(converted);
}

export function MeasurementDialog({
  unit,
  editing,
  triggerLabel,
  triggerVariant = "primary",
  triggerSize = "md",
}: {
  unit: UnitSystem;
  editing?: MeasurementRow;
  triggerLabel: string;
  triggerVariant?: "primary" | "secondary" | "outline" | "ghost";
  triggerSize?: "sm" | "md" | "lg";
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerSize}>
          {editing ? <Pencil className="size-4" /> : <Plus className="size-4" />}
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit measurement" : "Add measurement"}</DialogTitle>
          <DialogDescription>
            Stored in metric. Inputs are shown in {unit === "imperial" ? "inches and pounds" : "centimetres and kilograms"}.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const form = event.currentTarget;
            const formData = new FormData(form);
            // Convert display units back to canonical metric values.
            const convertWeight = (key: string) => {
              const value = formData.get(key);
              const kg = toKg(value as string, unit);
              formData.set(key, kg == null ? "" : String(kg));
            };
            const convertLength = (key: string) => {
              const value = formData.get(key);
              const cm = toCm(value as string, unit);
              formData.set(key, cm == null ? "" : String(cm));
            };
            convertWeight("weightKg");
            ["waistCm", "chestCm", "shouldersCm", "leftArmCm", "rightArmCm", "thighCm", "calfCm"].forEach(convertLength);
            if (editing) formData.set("id", editing.id);
            const result = await saveMeasurementAction(formData);
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not save the measurement.");
              return;
            }
            toast.success(result.message ?? "Saved.");
            setOpen(false);
            form.reset();
            router.refresh();
          }}
        >
          <Field label="Date" htmlFor="measurement-date">
            <Input
              id="measurement-date"
              name="date"
              type="date"
              required
              defaultValue={editing ? editing.date : today}
              max={today}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Body weight (${weightUnit(unit)})`} htmlFor="m-weight">
              <Input id="m-weight" name="weightKg" type="number" step="0.1" defaultValue={editing ? formatInput(editing.weightKg, (v) => displayWeight(v, unit)) : ""} placeholder="78" />
            </Field>
            <Field label={`Waist (${lengthUnit(unit)})`} htmlFor="m-waist">
              <Input id="m-waist" name="waistCm" type="number" step="0.1" defaultValue={editing ? formatInput(editing.waistCm, (v) => displayLength(v, unit)) : ""} />
            </Field>
            <Field label={`Chest (${lengthUnit(unit)})`} htmlFor="m-chest">
              <Input id="m-chest" name="chestCm" type="number" step="0.1" defaultValue={editing ? formatInput(editing.chestCm, (v) => displayLength(v, unit)) : ""} />
            </Field>
            <Field label={`Shoulders (${lengthUnit(unit)})`} htmlFor="m-shoulders">
              <Input id="m-shoulders" name="shouldersCm" type="number" step="0.1" defaultValue={editing ? formatInput(editing.shouldersCm, (v) => displayLength(v, unit)) : ""} />
            </Field>
            <Field label={`Left arm (${lengthUnit(unit)})`} htmlFor="m-left-arm" hint="Left side may be restricted after surgery, so measure only if comfortable.">
              <Input id="m-left-arm" name="leftArmCm" type="number" step="0.1" defaultValue={editing ? formatInput(editing.leftArmCm, (v) => displayLength(v, unit)) : ""} />
            </Field>
            <Field label={`Right arm (${lengthUnit(unit)})`} htmlFor="m-right-arm">
              <Input id="m-right-arm" name="rightArmCm" type="number" step="0.1" defaultValue={editing ? formatInput(editing.rightArmCm, (v) => displayLength(v, unit)) : ""} />
            </Field>
            <Field label={`Thigh (${lengthUnit(unit)})`} htmlFor="m-thigh">
              <Input id="m-thigh" name="thighCm" type="number" step="0.1" defaultValue={editing ? formatInput(editing.thighCm, (v) => displayLength(v, unit)) : ""} />
            </Field>
            <Field label={`Calf (${lengthUnit(unit)})`} htmlFor="m-calf">
              <Input id="m-calf" name="calfCm" type="number" step="0.1" defaultValue={editing ? formatInput(editing.calfCm, (v) => displayLength(v, unit)) : ""} />
            </Field>
          </div>
          <Field label="Notes" htmlFor="m-notes">
            <Textarea id="m-notes" name="notes" className="min-h-16 text-xs" defaultValue={editing?.notes ?? ""} placeholder="Measurement conditions, time of day, anything relevant." />
          </Field>
          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null} Save measurement
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MeasurementHistory({
  measurements,
  unit,
}: {
  measurements: MeasurementRow[];
  unit: UnitSystem;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = React.useState<string | null>(null);

  if (measurements.length === 0) {
    return (
      <EmptyState
        title="No measurements yet"
        description="Add body weight and tape measurements to start the charts. Nothing is estimated for you."
        action={<MeasurementDialog unit={unit} triggerLabel="Add measurement" triggerSize="sm" />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead>
            <tr className="border-b border-line text-[11px] text-muted-2">
              <th className="py-2 pr-2 font-medium">Date</th>
              <th className="py-2 pr-2 font-medium">Weight</th>
              <th className="py-2 pr-2 font-medium">Waist</th>
              <th className="py-2 pr-2 font-medium">Chest</th>
              <th className="py-2 pr-2 font-medium">Shoulders</th>
              <th className="py-2 pr-2 font-medium">L arm</th>
              <th className="py-2 pr-2 font-medium">R arm</th>
              <th className="py-2 pr-2 font-medium">Thigh</th>
              <th className="py-2 pr-2 font-medium">Calf</th>
              <th className="py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {measurements.map((row) => (
              <tr key={row.id} className="border-b border-line/60 last:border-0">
                <td className="py-2 pr-2 whitespace-nowrap">{formatDay(row.date)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatWeight(row.weightKg, unit)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatLength(row.waistCm, unit)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatLength(row.chestCm, unit)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatLength(row.shouldersCm, unit)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatLength(row.leftArmCm, unit)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatLength(row.rightArmCm, unit)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatLength(row.thighCm, unit)}</td>
                <td className="py-2 pr-2 tabular-nums">{formatLength(row.calfCm, unit)}</td>
                <td className="py-2">
                  <div className="flex items-center justify-end gap-1">
                    <MeasurementDialog unit={unit} editing={row} triggerLabel="Edit" triggerVariant="ghost" triggerSize="sm" />
                    <Button
                      variant="ghost"
                      size="iconSm"
                      aria-label={`Delete measurement from ${formatDay(row.date)}`}
                      disabled={deleting === row.id}
                      onClick={async () => {
                        if (!window.confirm(`Delete the measurement from ${formatDay(row.date)}?`)) return;
                        setDeleting(row.id);
                        const result = await deleteMeasurementAction(row.id);
                        setDeleting(null);
                        if (!result.ok) toast.error(result.error ?? "Could not delete.");
                        else {
                          toast.success("Measurement deleted.");
                          router.refresh();
                        }
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-2">
        Measurements are editable rather than overwritten. Editing an old entry does not change any charts until saved.
      </p>
    </div>
  );
}

export type PhotoRow = { id: string; date: string; viewName: string; notes: string | null };

export function PhotoManager({ photos }: { photos: PhotoRow[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [before, setBefore] = React.useState<string>(photos.at(-1)?.id ?? "");
  const [after, setAfter] = React.useState<string>(photos[0]?.id ?? "");
  const today = new Date().toISOString().slice(0, 10);

  const beforePhoto = photos.find((photo) => photo.id === before);
  const afterPhoto = photos.find((photo) => photo.id === after);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-muted">
          Images are stored outside the public folder and served through an authenticated route. They are never
          indexable or publicly reachable.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary" size="sm">
              <Upload className="size-3.5" /> Upload photo
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Upload a progress photo</DialogTitle>
              <DialogDescription>JPEG, PNG or WebP up to 8 MB. Stored privately for your account only.</DialogDescription>
            </DialogHeader>
            <form
              className="flex flex-col gap-3"
              onSubmit={async (event) => {
                event.preventDefault();
                setSaving(true);
                setError(null);
                const formData = new FormData(event.currentTarget);
                const result = await uploadPhotoAction(formData);
                setSaving(false);
                if (!result.ok) {
                  setError(result.error ?? "Upload failed.");
                  return;
                }
                toast.success(result.message ?? "Photo uploaded.");
                setOpen(false);
                router.refresh();
              }}
            >
              <Field label="Photo" htmlFor="photo-file">
                <input
                  id="photo-file"
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  className="w-full rounded-md border border-line-strong bg-elevated p-2 text-xs file:mr-3 file:rounded file:border-0 file:bg-surface-3 file:px-3 file:py-1.5 file:text-xs file:text-foreground"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date" htmlFor="photo-date">
                  <Input id="photo-date" name="date" type="date" defaultValue={today} max={today} required />
                </Field>
                <Field label="View" htmlFor="photo-view">
                  <Select id="photo-view" name="viewName" defaultValue="front">
                    <option value="front">Front</option>
                    <option value="side">Side</option>
                    <option value="back">Back</option>
                  </Select>
                </Field>
              </div>
              <Field label="Notes" htmlFor="photo-notes">
                <Textarea id="photo-notes" name="notes" className="min-h-16 text-xs" placeholder="Lighting, time of day, pose cues." />
              </Field>
              {error ? <p className="text-xs text-bad">{error}</p> : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Camera className="size-4" />} Upload
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {photos.length === 0 ? (
        <EmptyState
          icon={<Camera className="size-5" />}
          title="No progress photos"
          description="Upload a front, side or back photo to compare later. Photos stay private to your account."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo) => (
              <figure key={photo.id} className="group relative overflow-hidden rounded-md border border-line bg-elevated">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${photo.id}`} alt={`${photo.viewName} progress photo from ${formatDay(photo.date)}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/60 px-2 py-1.5 text-[10px] text-white">
                  <span>{formatDayShort(photo.date)} · {photo.viewName}</span>
                  <button
                    type="button"
                    aria-label={`Delete photo from ${formatDay(photo.date)}`}
                    className="rounded p-1 hover:bg-white/20"
                    onClick={async () => {
                      if (!window.confirm("Delete this photo?")) return;
                      const result = await deletePhotoAction(photo.id);
                      if (!result.ok) toast.error(result.error ?? "Could not delete.");
                      else {
                        toast.success("Photo deleted.");
                        router.refresh();
                      }
                    }}
                  >
                    <Trash2 className="size-3" />
                  </button>
                </figcaption>
              </figure>
            ))}
          </div>

          {photos.length >= 2 ? (
            <Card>
              <CardHeader>
                <SectionHeading title="Before / after comparison" description="Choose two dates to compare side by side." />
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Before" htmlFor="compare-before">
                    <Select id="compare-before" value={before} onChange={(event) => setBefore(event.target.value)}>
                      {photos.map((photo) => (
                        <option key={photo.id} value={photo.id}>{formatDayShort(photo.date)} · {photo.viewName}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="After" htmlFor="compare-after">
                    <Select id="compare-after" value={after} onChange={(event) => setAfter(event.target.value)}>
                      {photos.map((photo) => (
                        <option key={photo.id} value={photo.id}>{formatDayShort(photo.date)} · {photo.viewName}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[beforePhoto, afterPhoto].map((photo, index) => (
                    <div key={index} className="overflow-hidden rounded-md border border-line">
                      {photo ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/photos/${photo.id}`} alt={`${index === 0 ? "Before" : "After"} photo`} className="aspect-[3/4] w-full object-cover" />
                          <p className="bg-elevated px-2 py-1.5 text-[11px] text-muted">
                            {index === 0 ? "Before" : "After"}, {formatDay(photo.date)}
                          </p>
                        </>
                      ) : (
                        <div className="grid aspect-[3/4] place-items-center text-xs text-muted">Select a photo</div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}

export type PerfSeries = {
  exerciseId: string;
  name: string;
  points: { label: string; bestWeight: number; reps: number; volume: number; date: string }[];
};

export function ExercisePerformance({ series, unit }: { series: PerfSeries[]; unit: UnitSystem }) {
  const [selected, setSelected] = React.useState(series[0]?.exerciseId ?? "");
  const [metric, setMetric] = React.useState<"bestWeight" | "reps" | "volume">("bestWeight");
  const active = series.find((item) => item.exerciseId === selected);

  if (series.length === 0) {
    return (
      <EmptyState
        title="No exercise history yet"
        description="Finish a workout and each exercise will appear here with real performance points."
      />
    );
  }

  const points = active?.points ?? [];
  const chartPoints = points.map((point) => ({ label: point.label, value: point[metric] }));
  const hasLoad = points.some((point) => point.bestWeight > 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Exercise" htmlFor="perf-exercise" className="min-w-[220px] flex-1">
          <Select id="perf-exercise" value={selected} onChange={(event) => setSelected(event.target.value)}>
            {series.map((item) => (
              <option key={item.exerciseId} value={item.exerciseId}>{item.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Metric" htmlFor="perf-metric">
          <Select id="perf-metric" value={metric} onChange={(event) => setMetric(event.target.value as typeof metric)}>
            <option value="bestWeight">Best load</option>
            <option value="reps">Best reps</option>
            <option value="volume">Training volume</option>
          </Select>
        </Field>
      </div>
      {chartPoints.length >= 2 ? (
        <TrendChart
          data={chartPoints}
          unit={metric === "reps" ? "reps" : weightUnit(unit)}
          name={metric === "bestWeight" ? "Best load" : metric === "reps" ? "Best reps" : "Volume"}
          height={230}
        />
      ) : (
        <p className="rounded-md border border-line bg-elevated p-3 text-xs text-muted">
          One data point so far. Finish another session with this exercise to draw a trend.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-2">
        <span>{points.length} logged session{points.length === 1 ? "" : "s"}</span>
        {!hasLoad && metric === "bestWeight" ? <span>Load is 0 because this is a bodyweight movement. Try the reps metric.</span> : null}
        <span>Estimated 1RM is intentionally not calculated for rehabilitation-sensitive movements.</span>
      </div>
    </div>
  );
}

export function MeasurementCharts({
  measurements,
  unit,
}: {
  measurements: MeasurementRow[];
  unit: UnitSystem;
}) {
  const weight = measurements
    .filter((row) => row.weightKg != null)
    .map((row) => ({ label: formatDayShort(row.date), value: displayWeight(row.weightKg, unit) ?? 0 }));
  const waist = measurements
    .filter((row) => row.waistCm != null)
    .map((row) => ({ label: formatDayShort(row.date), value: displayLength(row.waistCm, unit) ?? 0 }));
  const chest = measurements
    .filter((row) => row.chestCm != null)
    .map((row) => ({ label: formatDayShort(row.date), value: displayLength(row.chestCm, unit) ?? 0 }));
  const arms = measurements
    .filter((row) => row.leftArmCm != null || row.rightArmCm != null)
    .map((row) => ({
      label: formatDayShort(row.date),
      left: displayLength(row.leftArmCm, unit),
      right: displayLength(row.rightArmCm, unit),
    }));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <SectionHeading title="Body weight" description={`${weight.length} measurement${weight.length === 1 ? "" : "s"} · ${weightUnit(unit)}`} />
        </CardHeader>
        <CardContent>
          {weight.length >= 2 ? <TrendChart data={weight} unit={weightUnit(unit)} name="Body weight" /> : <ChartPlaceholder count={weight.length} />}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <SectionHeading title="Waist" description={`${waist.length} measurement${waist.length === 1 ? "" : "s"} · ${lengthUnit(unit)}`} />
        </CardHeader>
        <CardContent>
          {waist.length >= 2 ? <TrendChart data={waist} unit={lengthUnit(unit)} name="Waist" color="var(--data)" /> : <ChartPlaceholder count={waist.length} />}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <SectionHeading title="Chest" description={`${chest.length} measurement${chest.length === 1 ? "" : "s"} · ${lengthUnit(unit)}`} />
        </CardHeader>
        <CardContent>
          {chest.length >= 2 ? <TrendChart data={chest} unit={lengthUnit(unit)} name="Chest" color="var(--data)" /> : <ChartPlaceholder count={chest.length} />}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <SectionHeading title="Arm measurements" description="Left and right tracked separately." />
        </CardHeader>
        <CardContent>
          {arms.length >= 2 ? (
            <MultiTrendChart
              data={arms}
              unit={lengthUnit(unit)}
              series={[
                { key: "right", label: "Right arm", color: "var(--data)" },
                { key: "left", label: "Left arm", color: "var(--accent)" },
              ]}
            />
          ) : (
            <ChartPlaceholder count={arms.length} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ChartPlaceholder({ count }: { count: number }) {
  return (
    <div className="flex h-[200px] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line-strong bg-elevated/40 px-4 text-center">
      <p className="text-xs font-medium text-foreground">
        {count === 0 ? "No measurements yet" : "One data point"}
      </p>
      <p className="max-w-xs text-[11px] leading-relaxed text-muted">
        {count === 0
          ? "Add at least two measurements to draw a real trend. The chart stays empty rather than showing invented data."
          : "Add another measurement on a different date to plot a trend line."}
      </p>
    </div>
  );
}

export function CompletionChart({ data }: { data: { label: string; value: number }[] }) {
  return (
    <div className="flex flex-col gap-2">
      <CompletionBars data={data} />
      <p className="text-[11px] text-muted-2">Completed sessions per week (program weeks with any logged sessions).</p>
    </div>
  );
}
