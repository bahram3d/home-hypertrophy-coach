import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/json";
import { getMedicalContext, accessFor } from "@/lib/medical-service";
import { PageHeader } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { ExerciseLibrary } from "./library";

export const metadata: Metadata = { title: "Exercise Library" };

export default async function ExercisesPage() {
  const user = await requireUser();
  const [exercises, favorites, medical] = await Promise.all([
    db.exercise.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.exerciseFavorite.findMany({ where: { userId: user.id }, select: { exerciseId: true } }),
    getMedicalContext(user.id),
  ]);

  const favoriteIds = new Set(favorites.map((f) => f.exerciseId));
  const items = exercises.map((exercise) => ({
    id: exercise.id,
    slug: exercise.slug,
    name: exercise.name,
    category: exercise.category,
    primary: parseList(exercise.primaryMuscles),
    secondary: parseList(exercise.secondaryMuscles),
    equipment: parseList(exercise.equipment),
    difficulty: exercise.difficulty,
    pattern: exercise.pattern,
    band: exercise.band,
    isFavorite: favoriteIds.has(exercise.id),
    access: accessFor(
      { slug: exercise.slug, category: exercise.category, upperBody: exercise.upperBody },
      medical,
    ).state,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Reference"
        title="Exercise Library"
        description={`${exercises.length} movements with original movement schematics, numbered technique steps, muscle maps and safety limits. Filter by training type to see the eight calisthenics categories, or by muscle, equipment and difficulty.`}
        actions={
          <Button asChild variant="secondary">
            <Link href="/philosophy">Training philosophy</Link>
          </Button>
        }
      />
      <ExerciseLibrary exercises={items} />
    </div>
  );
}
