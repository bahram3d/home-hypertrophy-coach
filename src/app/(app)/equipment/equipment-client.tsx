"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, HelpCircle, Loader2, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Badge, EmptyState, SectionHeading } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { confirmEquipmentAction, deleteEquipmentAction, saveEquipmentAction } from "@/app/actions/equipment";
import { EQUIPMENT_CATEGORIES, EQUIPMENT_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type EquipmentItem = {
  id: string;
  name: string;
  category: string;
  resistanceValue: number | null;
  resistanceUnit: string;
  quantity: number;
  confirmed: boolean;
  hasPhoto: boolean;
  notes: string | null;
  exercises: string[];
};

export type EquipmentExerciseOption = { slug: string; name: string; category: string; equipment: string[] };

function suggestionsFor(category: string, options: EquipmentExerciseOption[]) {
  const tags: Record<string, string[]> = {
    dumbbells: ["dumbbells"],
    resistance_band: ["resistance-band"],
    bench: ["bench", "chair"],
    barbell: ["dumbbells"],
    kettlebell: ["dumbbells"],
    machine: ["dumbbells"],
    bodyweight: ["bodyweight"],
    other: [],
  };
  const tagsWanted = tags[category] ?? [];
  if (tagsWanted.length === 0) return [];
  return options.filter((option) => option.equipment.some((tag) => tagsWanted.includes(tag))).map((option) => option.slug);
}

function EquipmentDialog({
  equipment,
  exerciseOptions,
  trigger,
}: {
  equipment?: EquipmentItem;
  exerciseOptions: EquipmentExerciseOption[];
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [category, setCategory] = React.useState(equipment?.category ?? "dumbbells");
  const [selected, setSelected] = React.useState<string[]>(equipment?.exercises ?? []);
  const [search, setSearch] = React.useState("");

  const grouped = React.useMemo(() => {
    const map = new Map<string, EquipmentExerciseOption[]>();
    for (const option of exerciseOptions) {
      if (search && !option.name.toLowerCase().includes(search.toLowerCase())) continue;
      const list = map.get(option.category) ?? [];
      list.push(option);
      map.set(option.category, list);
    }
    return Array.from(map.entries());
  }, [exerciseOptions, search]);

  const suggested = React.useMemo(() => suggestionsFor(category, exerciseOptions), [category, exerciseOptions]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{equipment ? "Edit equipment" : "Add equipment"}</DialogTitle>
          <DialogDescription>
            Record exactly what you have. Unknown items stay unconfirmed and are never assumed to be a weighted vest,
            medicine ball or ankle weights.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const formData = new FormData(event.currentTarget);
            // Reset checkboxes then append selected slugs.
            formData.delete("exerciseSlugs");
            selected.forEach((slug) => formData.append("exerciseSlugs", slug));
            if (equipment) formData.set("id", equipment.id);
            const result = await saveEquipmentAction(formData);
            setSaving(false);
            if (!result.ok) {
              setError(result.error ?? "Could not save the equipment.");
              return;
            }
            toast.success(result.message ?? "Equipment saved.");
            setOpen(false);
            router.refresh();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" htmlFor="equip-name" className="sm:col-span-2">
              <Input id="equip-name" name="name" defaultValue={equipment?.name ?? ""} required placeholder="e.g. Grey plate, 5 kg" />
            </Field>
            <Field label="Category" htmlFor="equip-category">
              <Select
                id="equip-category"
                name="category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                {EQUIPMENT_CATEGORIES.map((value) => (
                  <option key={value} value={value}>{EQUIPMENT_LABELS[value]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Quantity" htmlFor="equip-quantity">
              <Input id="equip-quantity" name="quantity" type="number" min={1} max={50} defaultValue={equipment?.quantity ?? 1} required />
            </Field>
            <Field label="Weight / resistance" htmlFor="equip-value" hint="Leave blank if you do not know it yet.">
              <Input id="equip-value" name="resistanceValue" type="number" min={0} max={500} step="0.1" defaultValue={equipment?.resistanceValue ?? ""} />
            </Field>
            <Field label="Unit" htmlFor="equip-unit">
              <Select id="equip-unit" name="resistanceUnit" defaultValue={equipment?.resistanceUnit ?? "kg"}>
                <option value="kg">kg</option>
                <option value="lb">lb</option>
                <option value="level">band level</option>
                <option value="unknown">unknown</option>
              </Select>
            </Field>
          </div>
          <Field label="Notes" htmlFor="equip-notes">
            <Textarea
              id="equip-notes"
              name="notes"
              className="min-h-16 text-xs"
              defaultValue={equipment?.notes ?? ""}
              placeholder="Condition, colour, where it is stored, what needs identifying."
            />
          </Field>
          <Field label="Photo" htmlFor="equip-photo" hint={equipment?.hasPhoto ? "Uploading a new photo replaces the current one." : "JPEG, PNG or WebP, up to 8 MB."}>
            <input
              id="equip-photo"
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="w-full rounded-md border border-line-strong bg-elevated p-2 text-xs file:mr-3 file:rounded file:border-0 file:bg-surface-3 file:px-3 file:py-1.5 file:text-xs file:text-foreground"
            />
          </Field>
          <label className="flex items-start gap-3 rounded-md border border-line bg-elevated p-3">
            <input type="checkbox" name="confirmed" defaultChecked={equipment?.confirmed ?? false} className="mt-0.5 size-4 accent-[var(--accent)]" />
            <span className="text-xs leading-relaxed text-muted">
              <span className="block font-medium text-foreground">I have confirmed what this equipment is</span>
              Type, weight and condition checked by me. Unconfirmed items remain flagged throughout the app.
            </span>
          </label>

          <div className="rounded-md border border-line bg-elevated p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Compatible exercises</p>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected((prev) => Array.from(new Set([...prev, ...suggested])))}
                  disabled={suggested.length === 0}
                >
                  Add suggested
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelected([])}>
                  Clear
                </Button>
              </div>
            </div>
            <p className="mt-1 text-[11px] text-muted-2">
              {suggested.length} suggested for {EQUIPMENT_LABELS[category]}. Compatibility is informational; medical
              clearance still decides what you can load.
            </p>
            <Input
              className="mt-2 h-9 text-xs"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter exercises"
              aria-label="Filter compatible exercises"
            />
            <div className="mt-2 max-h-56 overflow-y-auto pr-1">
              {grouped.map(([group, options]) => (
                <details key={group} className="group mb-1 rounded border border-line bg-surface/60" open={Boolean(search)}>
                  <summary className="cursor-pointer px-2 py-1.5 text-[11px] font-medium text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                    {group} ({options.length})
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
            <p className="mt-2 text-[11px] text-accent">{selected.length} exercise{selected.length === 1 ? "" : "s"} linked</p>
          </div>

          {error ? <p className="text-xs text-bad">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : null} {equipment ? "Save changes" : "Add equipment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EquipmentManager({
  equipment,
  exerciseOptions,
}: {
  equipment: EquipmentItem[];
  exerciseOptions: EquipmentExerciseOption[];
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const exerciseBySlug = new Map(exerciseOptions.map((option) => [option.slug, option]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeading
          title="Inventory"
          description={`${equipment.length} item${equipment.length === 1 ? "" : "s"} · ${equipment.filter((item) => !item.confirmed).length} still to identify`}
        />
        <EquipmentDialog
          exerciseOptions={exerciseOptions}
          trigger={
            <Button>
              <Plus className="size-4" /> Add equipment
            </Button>
          }
        />
      </div>

      {equipment.length === 0 ? (
        <EmptyState
          icon={<Wrench className="size-5" />}
          title="No equipment recorded"
          description="Add what you actually have. The program will mark movements that need unconfirmed items."
          action={
            <EquipmentDialog
              exerciseOptions={exerciseOptions}
              trigger={<Button variant="secondary" size="sm"><Plus className="size-3.5" /> Add your first item</Button>}
            />
          }
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {equipment.map((item) => {
            const linked = item.exercises.map((slug) => exerciseBySlug.get(slug)).filter(Boolean);
            const isExpanded = expanded === item.id;
            return (
              <li key={item.id}>
                <Card className={cn("h-full", !item.confirmed && "border-warn/30")}>
                  <CardContent className="flex h-full flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 gap-3">
                        {item.hasPhoto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/equipment-photos/${item.id}`}
                            alt={`${item.name} photo`}
                            className="size-14 shrink-0 rounded-md border border-line object-cover"
                          />
                        ) : (
                          <span className="grid size-14 shrink-0 place-items-center rounded-md border border-line bg-elevated text-muted-2">
                            <Camera className="size-5" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground-strong">{item.name}</p>
                          <p className="mt-0.5 text-[11px] text-muted">{EQUIPMENT_LABELS[item.category] ?? item.category}</p>
                          <p className="mt-1 text-[11px] text-muted">
                            {item.resistanceValue != null ? `${item.resistanceValue} ${item.resistanceUnit}` : "Load not recorded"} · qty {item.quantity}
                          </p>
                        </div>
                      </div>
                      {item.confirmed ? (
                        <Badge tone="good"><CheckCircle2 className="size-2.5" /> Confirmed</Badge>
                      ) : (
                        <Badge tone="warn"><HelpCircle className="size-2.5" /> Identify</Badge>
                      )}
                    </div>

                    {item.notes ? <p className="text-[11px] leading-relaxed text-muted">{item.notes}</p> : null}

                    <div className="mt-auto flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setExpanded(isExpanded ? null : item.id)}
                        aria-expanded={isExpanded}
                        className="flex items-center justify-between text-[11px] text-muted hover:text-foreground"
                      >
                        <span>{linked.length} compatible exercise{linked.length === 1 ? "" : "s"}</span>
                        <span className="text-accent">{isExpanded ? "Hide" : "Show"}</span>
                      </button>
                      {isExpanded ? (
                        linked.length ? (
                          <ul className="max-h-40 overflow-y-auto rounded border border-line bg-elevated p-2 text-[11px] text-muted">
                            {linked.map((option) => (
                              <li key={option!.slug} className="py-0.5">{option!.name}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11px] text-muted-2">No exercises linked yet. Edit and add compatibility.</p>
                        )
                      ) : null}
                      <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
                        <div className="flex items-center gap-1">
                          <EquipmentDialog
                            equipment={item}
                            exerciseOptions={exerciseOptions}
                            trigger={<Button variant="ghost" size="iconSm" aria-label={`Edit ${item.name}`}><Pencil className="size-3.5" /></Button>}
                          />
                          <Button
                            variant="ghost"
                            size="iconSm"
                            aria-label={`Delete ${item.name}`}
                            disabled={pendingId === item.id}
                            onClick={async () => {
                              if (!window.confirm(`Delete ${item.name}?`)) return;
                              setPendingId(item.id);
                              const result = await deleteEquipmentAction(item.id);
                              setPendingId(null);
                              if (!result.ok) toast.error(result.error ?? "Could not delete.");
                              else {
                                toast.success("Equipment removed.");
                                router.refresh();
                              }
                            }}
                          >
                            {pendingId === item.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                          </Button>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            const result = await confirmEquipmentAction(item.id, !item.confirmed);
                            if (!result.ok) toast.error(result.error ?? "Could not update.");
                            else {
                              toast.success(result.message ?? "Updated.");
                              router.refresh();
                            }
                          }}
                        >
                          {item.confirmed ? "Mark unconfirmed" : "Mark confirmed"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Card>
        <CardHeader>
          <SectionHeading
            title="Unknown equipment stays unknown"
            description="The application never guesses that an unidentified item is a weighted vest, medicine ball, kettlebell or ankle weights."
          />
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2 text-[11px] leading-relaxed text-muted">
            <li>· Weigh it, photograph it, then record the actual resistance and unit.</li>
            <li>· Bands: record each distinct band separately once you can identify its level.</li>
            <li>· Unconfirmed items still appear in compatibility lists but are flagged on the program page.</li>
            <li>· Equipment changes never modify your medical restrictions.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
