import "server-only";

import { db } from "./db";
import {
  advancedTechniquesPermitted,
  clearanceLabel,
  evaluateExerciseAccess,
  type ClearanceInput,
  type ExerciseAccess,
  type RestrictionInput,
} from "./medical";

export async function getMedicalContext(userId: string) {
  const [clearance, restrictions] = await Promise.all([
    db.medicalClearance.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } }),
    db.medicalRestriction.findMany({ where: { userId, status: "active" }, orderBy: { createdAt: "desc" } }),
  ]);
  const clearanceInput: ClearanceInput = clearance
    ? {
        status: clearance.status,
        approvedMovements: clearance.approvedMovements,
        loadRestriction: clearance.loadRestriction,
        romRestriction: clearance.romRestriction,
        otherLimitations: clearance.otherLimitations,
      }
    : null;
  const restrictionInputs: RestrictionInput[] = restrictions.map((r) => ({
    id: r.id,
    side: r.side,
    region: r.region,
    restrictionType: r.restrictionType,
    status: r.status,
    exerciseSlugs: r.exerciseSlugs,
    maxLoadKg: r.maxLoadKg,
    romLimit: r.romLimit,
    avoidFailure: r.avoidFailure,
    avoidAdvancedTechniques: r.avoidAdvancedTechniques,
    guidance: r.guidance,
  }));
  return {
    clearance,
    restrictions,
    clearanceInput,
    restrictionInputs,
    label: clearanceLabel(clearanceInput),
    gateOpen: clearanceInput?.status === "cleared" || clearanceInput?.status === "restricted",
  };
}

export type MedicalContext = Awaited<ReturnType<typeof getMedicalContext>>;

export function accessFor(
  exercise: { slug: string; category: string; upperBody: boolean },
  context: MedicalContext,
): ExerciseAccess {
  return evaluateExerciseAccess(exercise, {
    clearance: context.clearanceInput,
    restrictions: context.restrictionInputs,
  });
}

export function advancedFor(context: MedicalContext, profileEnabled: boolean) {
  return advancedTechniquesPermitted(context.clearanceInput, context.restrictionInputs, profileEnabled);
}
