/**
 * Progressive overload engine.
 *
 * Rules are intentionally conservative: progression is only suggested when the
 * prescribed work was completed, at least one rep was left in reserve, and no
 * pain was reported. Medical restrictions always win.
 */

export type LoggedSet = {
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  completed: boolean;
  painScore?: number | null;
  isWarmup?: boolean;
};

export type Prescription = {
  sets: number;
  repMin: number;
  repMax: number;
  targetRir: number;
  isIsometric?: boolean;
  equipmentLimited?: boolean;
};

export type ProgressionAction =
  | "add_load"
  | "add_reps"
  | "hold"
  | "reduce"
  | "technique"
  | "blocked";

export type ProgressionSuggestion = {
  action: ProgressionAction;
  headline: string;
  rationale: string;
  suggestedWeightKg: number | null;
  suggestedRepTarget: number | null;
  medicalHold: boolean;
};

const roundToHalfKg = (kg: number) => Math.round(kg * 2) / 2;

export function suggestProgression(input: {
  lastSets: LoggedSet[];
  prescription: Prescription;
  medicalBlocked: boolean;
  restrictedMaxLoadKg?: number | null;
  avoidFailure?: boolean;
  painReported?: boolean;
}): ProgressionSuggestion {
  const { prescription } = input;
  const working = input.lastSets.filter((s) => s.completed && !s.isWarmup);

  if (input.medicalBlocked) {
    return {
      action: "blocked",
      headline: "Loading withheld pending clearance",
      rationale:
        "This movement cannot be progressed until your clinician's clearance and limits are recorded in Medical & Safety.",
      suggestedWeightKg: null,
      suggestedRepTarget: null,
      medicalHold: true,
    };
  }

  if (input.painReported || working.some((s) => (s.painScore ?? 0) > 0)) {
    return {
      action: "hold",
      headline: "Hold the load — pain was reported",
      rationale:
        "Pain during a set means the current load is not appropriate. Keep the same weight, reduce range if needed, and seek clinical advice if symptoms persist.",
      suggestedWeightKg: working[0]?.weightKg ?? null,
      suggestedRepTarget: prescription.repMin,
      medicalHold: false,
    };
  }

  if (working.length === 0) {
    return {
      action: "hold",
      headline: "Baseline not established",
      rationale: "Log at least one working set before the app can suggest progression.",
      suggestedWeightKg: null,
      suggestedRepTarget: prescription.repMin,
      medicalHold: false,
    };
  }

  if (working.length < prescription.sets) {
    return {
      action: "hold",
      headline: `Complete all ${prescription.sets} sets first`,
      rationale: `Only ${working.length} working set${working.length === 1 ? "" : "s"} were logged. Progression needs the full prescribed volume.`,
      suggestedWeightKg: working[0]?.weightKg ?? null,
      suggestedRepTarget: prescription.repMin,
      medicalHold: false,
    };
  }

  const reps = working.map((s) => s.reps ?? 0);
  const minReps = Math.min(...reps);
  const maxReps = Math.max(...reps);
  const totalReps = reps.reduce((a, b) => a + b, 0);
  const targetTotal = prescription.repMin * prescription.sets;
  const rirs = working.map((s) => s.rir).filter((v): v is number => typeof v === "number");
  const avgRir = rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null;
  const topWeight = Math.max(...working.map((s) => s.weightKg ?? 0));
  const targetRir = input.avoidFailure ? Math.max(2, prescription.targetRir) : prescription.targetRir;
  const clampLoad = (kg: number) =>
    input.restrictedMaxLoadKg != null ? Math.min(kg, input.restrictedMaxLoadKg) : kg;

  if (input.prescription.isIsometric) {
    const held = Math.max(...reps);
    if (held >= prescription.repMax - 2) {
      return {
        action: "add_reps",
        headline: "Add 5–10 seconds to each hold",
        rationale: `Your best hold was ${held}s against a ${prescription.repMin}–${prescription.repMax}s target, with good control. Extend the hold before adding difficulty.`,
        suggestedWeightKg: null,
        suggestedRepTarget: Math.min(prescription.repMax + 10, held + 5),
        medicalHold: false,
      };
    }
    return {
      action: "hold",
      headline: "Hold the current duration",
      rationale: "Build to the top of the prescribed hold range with a neutral spine before progressing.",
      suggestedWeightKg: null,
      suggestedRepTarget: prescription.repMax,
      medicalHold: false,
    };
  }

  if (totalReps < targetTotal) {
    return {
      action: "hold",
      headline: "Repeat this prescription",
      rationale: `You logged ${totalReps} reps against a target of ${targetTotal}. Stay at this load and aim to complete the prescribed sets before increasing challenge.`,
      suggestedWeightKg: topWeight || null,
      suggestedRepTarget: prescription.repMin,
      medicalHold: false,
    };
  }

  // A clinician's load ceiling outranks every add-load branch below: the app must
  // never suggest more resistance than the restriction allows.
  if (input.restrictedMaxLoadKg != null && topWeight >= input.restrictedMaxLoadKg) {
    return {
      action: "add_reps",
      headline: "Load ceiling reached — progress reps",
      rationale: `Your medical restriction caps this movement at ${input.restrictedMaxLoadKg} kg. Add reps or improve control instead of adding weight.`,
      suggestedWeightKg: Math.min(topWeight, input.restrictedMaxLoadKg),
      suggestedRepTarget: Math.min(prescription.repMax + 2, maxReps + 1),
      medicalHold: true,
    };
  }

  if (maxReps > prescription.repMax + 2) {
    return {
      action: "add_load",
      headline: "The load is too light — add resistance",
      rationale: `You reached ${maxReps} reps, well above the ${prescription.repMax}-rep ceiling. Move up to the next available resistance and reset to the bottom of the range.`,
      suggestedWeightKg:
        topWeight > 0 ? clampLoad(roundToHalfKg(topWeight + Math.max(0.5, topWeight * 0.05))) : null,
      suggestedRepTarget: prescription.repMin,
      medicalHold: false,
    };
  }

  if (
    minReps >= prescription.repMax &&
    avgRir !== null &&
    avgRir >= Math.max(2, targetRir)
  ) {
    if (prescription.equipmentLimited || topWeight === 0) {
      return {
        action: "add_reps",
        headline: "Add 1–2 reps per set",
        rationale:
          "Every set reached the top of the rep range with reps in reserve. With fixed dumbbells, reps are the cleanest lever before adding band tension.",
        suggestedWeightKg: topWeight || null,
        suggestedRepTarget: Math.min(prescription.repMax + 3, prescription.repMax + 2),
        medicalHold: false,
      };
    }
    return {
      action: "add_load",
      headline: "Add the smallest available load",
      rationale: `All sets hit ${prescription.repMax}+ reps with about ${avgRir.toFixed(1)} RIR. Increase resistance modestly and rebuild reps from ${prescription.repMin}.`,
      suggestedWeightKg:
        topWeight > 0 ? clampLoad(roundToHalfKg(topWeight + Math.max(0.5, topWeight * 0.05))) : null,
      suggestedRepTarget: prescription.repMin,
      medicalHold: false,
    };
  }

  if (minReps <= prescription.repMin && avgRir !== null && avgRir <= 0) {
    return {
      action: "reduce",
      headline: "Reduce the load slightly",
      rationale:
        "The last set was at or beyond failure at the bottom of the rep range. Back off roughly 5–10% so the work stays productive.",
      suggestedWeightKg: topWeight > 0 ? roundToHalfKg(topWeight * 0.92) : null,
      suggestedRepTarget: prescription.repMin,
      medicalHold: false,
    };
  }

  return {
    action: "add_reps",
    headline: "Add one rep to your weakest set",
    rationale: `You are inside the ${prescription.repMin}–${prescription.repMax} range with ${avgRir != null ? `${avgRir.toFixed(1)} RIR` : "reps in reserve"}. Add a single rep next session while keeping technique identical.`,
    suggestedWeightKg: topWeight || null,
    suggestedRepTarget: Math.min(prescription.repMax, minReps + 1),
    medicalHold: false,
  };
}

/** Volume for display only — never used for rehab-sensitive 1RM estimates. */
export function setVolumeKg(weightKg: number | null, reps: number | null): number {
  if (!weightKg || !reps) return 0;
  return Math.round(weightKg * reps * 10) / 10;
}
