import { db } from "./db";
import { toJson } from "./json";
import { PHASES, SUBSTITUTIONS, buildProgramDays } from "./program-template";

/**
 * Materialise the 12-week template for a user. The template is per-user so the
 * program stays editable without touching global content.
 */
export async function createProgramForUser(
  userId: string,
  options: { startDate?: Date; name?: string } = {},
) {
  const startDate = options.startDate ?? new Date();
  const exerciseRows = await db.exercise.findMany({ select: { id: true, slug: true } });
  const exerciseBySlug = new Map(exerciseRows.map((e) => [e.slug, e.id]));

  const program = await db.workoutProgram.create({
    data: {
      userId,
      name: options.name ?? "Home Hypertrophy — 12 Week",
      startDate,
      isActive: true,
    },
  });

  const phaseRows = await Promise.all(
    PHASES.map((phase) =>
      db.trainingPhase.create({
        data: {
          programId: program.id,
          number: phase.number,
          name: phase.name,
          startWeek: phase.startWeek,
          endWeek: phase.endWeek,
          objectives: toJson(phase.objectives),
          description: phase.description,
          volumeNote: phase.volumeNote,
          intensityNote: phase.intensityNote,
        },
      }),
    ),
  );
  const phaseByNumber = new Map(phaseRows.map((p) => [p.number, p.id]));

  const days = buildProgramDays();
  for (const day of days) {
    const phaseNumber = day.week <= 4 ? 1 : day.week <= 8 ? 2 : 3;
    const prescription = day.exercises
      .map((exercise, index) => {
        const exerciseId = exerciseBySlug.get(exercise.slug);
        if (!exerciseId) return null;
        const substitutes = (SUBSTITUTIONS[exercise.slug] ?? [])
          .filter((slug) => exerciseBySlug.has(slug))
          .map((slug) => ({ slug, id: exerciseBySlug.get(slug)! }));
        return {
          exerciseId,
          order: index + 1,
          sets: exercise.sets,
          repMin: exercise.repMin,
          repMax: exercise.repMax,
          restSeconds: exercise.restSeconds,
          tempo: exercise.tempo,
          targetRir: exercise.targetRir,
          notes: exercise.notes ?? null,
          substitutes: toJson(substitutes),
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);

    await db.workoutDay.create({
      data: {
        programId: program.id,
        phaseId: phaseByNumber.get(phaseNumber) ?? null,
        week: day.week,
        dayOfWeek: day.dayOfWeek,
        type: day.type,
        title: day.title,
        focus: day.focus,
        notes: day.notes ?? null,
        exercises: { create: prescription },
      },
    });
  }

  return program;
}

/** Deactivate old programs and rebuild the template for a user. */
export async function resetProgramForUser(userId: string, startDate?: Date) {
  await db.workoutProgram.updateMany({ where: { userId }, data: { isActive: false } });
  return createProgramForUser(userId, { startDate });
}
