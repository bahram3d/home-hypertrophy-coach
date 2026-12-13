import type { Metadata } from "next";
import Link from "next/link";
import { Package, ShieldCheck, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/json";
import { Badge, PageHeader, Stat } from "@/components/ui/display";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EquipmentManager, type EquipmentExerciseOption, type EquipmentItem } from "./equipment-client";

export const metadata: Metadata = { title: "Equipment" };

export default async function EquipmentPage() {
  const user = await requireUser();
  const [equipment, exercises] = await Promise.all([
    db.equipment.findMany({ where: { userId: user.id }, orderBy: [{ confirmed: "asc" }, { createdAt: "asc" }] }),
    db.exercise.findMany({
      select: { slug: true, name: true, category: true, equipment: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
  ]);

  const items: EquipmentItem[] = equipment.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    resistanceValue: item.resistanceValue,
    resistanceUnit: item.resistanceUnit,
    quantity: item.quantity,
    confirmed: item.confirmed,
    hasPhoto: Boolean(item.photoFileName),
    notes: item.notes,
    exercises: parseList(item.exercises),
  }));

  const exerciseOptions: EquipmentExerciseOption[] = exercises.map((exercise) => ({
    slug: exercise.slug,
    name: exercise.name,
    category: exercise.category,
    equipment: parseList(exercise.equipment),
  }));

  const unconfirmed = items.filter((item) => !item.confirmed);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Home gym"
        title="Equipment"
        description="A living inventory of what you actually own. Record resistance, quantity, photos and which movements each item supports, with no code changes required."
        actions={
          <Button asChild variant="secondary">
            <Link href="/program">See how it changes the program</Link>
          </Button>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat label="Items recorded" value={items.length} hint="Confirmed and unconfirmed" />
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat label="Confirmed" value={items.filter((item) => item.confirmed).length} hint="Type and resistance checked" />
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <Stat label="Needs identification" value={unconfirmed.length} hint="Never assumed to be something else" />
        </div>
      </section>

      {unconfirmed.length > 0 ? (
        <Alert tone="warn" title={`${unconfirmed.length} item${unconfirmed.length === 1 ? "" : "s"} still unidentified`}>
          <AlertDescription>
            {unconfirmed.map((item) => item.name).join(" · ")}. Identify the type, weight and condition before using
            them. The app will not substitute an assumption for a measurement.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert tone="good" title="Everything is identified">
          <AlertDescription>
            Every recorded item is confirmed. Keep an eye on band condition and dumbbell collars before each session.
          </AlertDescription>
        </Alert>
      )}

      <EquipmentManager equipment={items} exerciseOptions={exerciseOptions} />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-card border border-line bg-surface p-4">
          <Package className="size-4 text-accent" />
          <p className="mt-2 text-xs font-semibold text-foreground">Fixed loads are the constraint</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            With a 12 lb pair, load jumps are coarse. The progression engine prefers reps, tempo, range and band
            tension before suggesting a new dumbbell.
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <ShieldCheck className="size-4 text-accent" />
          <p className="mt-2 text-xs font-semibold text-foreground">Equipment never overrides clearance</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Owning a dumbbell does not make a movement permitted. Medical restrictions are checked first on every
            logged set.
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <TriangleAlert className="size-4 text-accent" />
          <p className="mt-2 text-xs font-semibold text-foreground">Check before you load</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Inspect bands for nicks, confirm door anchors are secure, and make sure chairs or steps cannot slide.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="outline">Photos stored privately</Badge>
        <Badge tone="outline">Compatibility is informational</Badge>
        <Badge tone="outline">Editable any time</Badge>
      </div>
    </div>
  );
}
