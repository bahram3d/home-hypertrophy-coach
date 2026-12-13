"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";

export async function toggleFavoriteAction(exerciseId: string) {
  const user = await requireActionUser();
  const existing = await db.exerciseFavorite.findUnique({
    where: { userId_exerciseId: { userId: user.id, exerciseId } },
  });
  if (existing) {
    await db.exerciseFavorite.delete({ where: { id: existing.id } });
  } else {
    const exercise = await db.exercise.findUnique({ where: { id: exerciseId }, select: { slug: true } });
    if (!exercise) return { ok: false, error: "Exercise not found." };
    await db.exerciseFavorite.create({ data: { userId: user.id, exerciseId } });
  }
  revalidatePath("/exercises");
  return { ok: true, favorite: !existing };
}
