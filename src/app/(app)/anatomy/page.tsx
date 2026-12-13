import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/json";
import { accessFor, getMedicalContext } from "@/lib/medical-service";
import { PageHeader } from "@/components/ui/display";
import { musclesFor } from "@/lib/anatomy";
import { AnatomyExplorer, type AnatomyExercise } from "./anatomy-explorer";

export const metadata: Metadata = { title: "Muscle Map" };

/** Equipment tags that mean "no equipment" and tags that map to an owned category. */
const FREE_TAGS = new Set(["bodyweight", "wall", "stairs", "mat", "towel"]);
const TAG_CATEGORY: Record<string, string> = {
  dumbbells: "dumbbells",
  "resistance-band": "resistance_band",
  bench: "bench",
  chair: "bench",
  "pull-up-bar": "pull_up_bar",
};

export default async function AnatomyPage() {
  const user = await requireUser();
  const [exercises, progress, equipment, medical] = await Promise.all([
    db.exercise.findMany({
      orderBy: [{ category: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        category: true,
        primaryMuscles: true,
        secondaryMuscles: true,
        equipment: true,
        difficulty: true,
        upperBody: true,
      },
    }),
    db.exerciseProgress.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      select: { exerciseId: true, date: true, bestReps: true, bestWeightKg: true },
    }),
    db.equipment.findMany({ where: { userId: user.id }, select: { category: true, name: true, confirmed: true } }),
    getMedicalContext(user.id),
  ]);

  const owned = new Set(equipment.map((item) => item.category));
  const latest = new Map<string, { date: Date; bestReps: number; bestWeightKg: number; count: number }>();
  for (const row of progress) {
    const existing = latest.get(row.exerciseId);
    if (existing) {
      existing.count += 1;
      existing.bestReps = Math.max(existing.bestReps, row.bestReps);
      existing.bestWeightKg = Math.max(existing.bestWeightKg, row.bestWeightKg);
    } else {
      latest.set(row.exerciseId, {
        date: row.date,
        bestReps: row.bestReps,
        bestWeightKg: row.bestWeightKg,
        count: 1,
      });
    }
  }

  const items: AnatomyExercise[] = exercises.map((exercise) => {
    const tags = parseList(exercise.equipment);
    const requiresOwned = tags.filter((tag) => !FREE_TAGS.has(tag));
    const available = requiresOwned.every((tag) => {
      const category = TAG_CATEGORY[tag];
      return category ? owned.has(category) : true;
    });
    const access = accessFor(
      { slug: exercise.slug, category: exercise.category, upperBody: exercise.upperBody },
      medical,
    );
    const history = latest.get(exercise.id);
    return {
      id: exercise.id,
      slug: exercise.slug,
      name: exercise.name,
      category: exercise.category,
      difficulty: exercise.difficulty,
      equipment: tags,
      access: access.state,
      accessReason: access.reasons[0] ?? null,
      muscles: musclesFor([
        ...parseList(exercise.primaryMuscles),
        ...parseList(exercise.secondaryMuscles),
      ]),
      available,
      lastTrainedAt: history ? history.date.toISOString() : null,
      bestReps: history?.bestReps ?? 0,
      bestWeightKg: history?.bestWeightKg ?? 0,
      loggedSessions: history?.count ?? 0,
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Anatomy"
        title="Muscle Map"
        description="Select a muscle group on the front or back figure to see the movements that train it, what your equipment covers, your logged history and the time since you last trained it."
      />
      <AnatomyExplorer items={items} />
    </div>
  );
}
