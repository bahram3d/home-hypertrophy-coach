/**
 * Medical clearance enforcement.
 *
 * The rule this module exists to guarantee: no upper-body resistance loading is
 * available until a clinician's clearance has been explicitly recorded. A
 * pain-free rep is not clearance, and no UI dismissal can bypass this.
 */

export type ExerciseSafetyInput = {
  slug: string;
  category: string;
  upperBody: boolean;
};

/** Categories whose loading depends on upper-body clearance. */
export const UPPER_BODY_CATEGORIES = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms"] as const;

export function isUpperBodyCategory(category: string): boolean {
  return (UPPER_BODY_CATEGORIES as readonly string[]).includes(category);
}

export type ClearanceInput = {
  status: string; // pending | cleared | restricted | declined
  approvedMovements: string;
  loadRestriction: string;
  romRestriction: string;
  otherLimitations: string;
} | null;

export type RestrictionInput = {
  id: string;
  side: string; // left | right | bilateral
  region: string;
  restrictionType: string;
  status: string;
  exerciseSlugs: string;
  maxLoadKg: number | null;
  romLimit: string | null;
  avoidFailure: boolean;
  avoidAdvancedTechniques: boolean;
  guidance: string | null;
};

export type AccessState = "cleared" | "caution" | "restricted" | "blocked";

export type ExerciseAccess = {
  state: AccessState;
  reasons: string[];
  maxLoadKg: number | null;
  avoidFailure: boolean;
  avoidAdvanced: boolean;
  cleared: boolean;
  matchedRestrictions: RestrictionInput[];
};

const UPPER_CATEGORIES = new Set([
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Forearms",
]);
const TRUNK_CATEGORIES = new Set(["Abdominals", "Core"]);

export function categoryRegion(category: string): "upper_limb" | "trunk" | "lower_limb" {
  if (UPPER_CATEGORIES.has(category)) return "upper_limb";
  if (TRUNK_CATEGORIES.has(category)) return "trunk";
  return "lower_limb";
}

function regionMatches(restrictionRegion: string, category: string) {
  const region = categoryRegion(category);
  if (restrictionRegion === region) return true;
  if (restrictionRegion === "upper_limb" && region === "upper_limb") return true;
  if (restrictionRegion === "left_shoulder" || restrictionRegion === "left_elbow" || restrictionRegion === "left_wrist") {
    return region === "upper_limb";
  }
  return false;
}

function parseSlugs(value: string): string[] {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export type ClearanceStatus =
  | "pending"
  | "cleared"
  | "restricted"
  | "declined";

export function clearanceStatus(clearance: ClearanceInput): ClearanceStatus {
  const status = clearance?.status ?? "pending";
  if (status === "cleared" || status === "restricted" || status === "declined") return status;
  return "pending";
}

export function clearanceLabel(clearance: ClearanceInput): string {
  switch (clearanceStatus(clearance)) {
    case "cleared":
      return "Cleared by clinician";
    case "restricted":
      return "Cleared with restrictions";
    case "declined":
      return "Not cleared";
    default:
      return "Pending clinician clearance";
  }
}

/**
 * Evaluate whether a movement may be loaded, and under what limits.
 */
export function evaluateExerciseAccess(
  exercise: ExerciseSafetyInput,
  context: { clearance: ClearanceInput; restrictions: RestrictionInput[] },
): ExerciseAccess {
  const status = clearanceStatus(context.clearance);
  const activeRestrictions = (context.restrictions ?? []).filter((r) => r.status === "active");

  const base: ExerciseAccess = {
    state: "cleared",
    reasons: [],
    maxLoadKg: null,
    avoidFailure: false,
    avoidAdvanced: false,
    cleared: true,
    matchedRestrictions: [],
  };

  if (status !== "cleared" && status !== "restricted") {
    if (exercise.upperBody) {
      return {
        ...base,
        state: "blocked",
        cleared: false,
        avoidFailure: true,
        avoidAdvanced: true,
        reasons: [
          "Upper-body resistance loading requires recorded clinician clearance.",
          "Pain-free movement does not count as clearance.",
          status === "declined"
            ? "Your clinician has not cleared resistance training for the upper body."
            : "Record your clinician's approved movements and limits in Medical & Safety.",
        ],
        matchedRestrictions: activeRestrictions,
      };
    }
    return {
      ...base,
      state: "caution",
      avoidFailure: true,
      avoidAdvanced: true,
      reasons: [
        "Lower-body work is not gated by upper-body clearance, but keep the left arm unloaded and stop for any concerning symptom.",
      ],
      matchedRestrictions: activeRestrictions,
    };
  }

  if (status === "restricted") {
    const approved = parseSlugs(context.clearance?.approvedMovements ?? "[]");
    const isApproved =
      approved.includes(exercise.slug) || approved.includes(exercise.category) || approved.includes("*");
    if (!isApproved) {
      return {
        ...base,
        state: "blocked",
        cleared: false,
        avoidFailure: true,
        avoidAdvanced: true,
        reasons: [
          "This movement is not on your clinician's approved list.",
          context.clearance?.loadRestriction
            ? `Recorded load restriction: ${context.clearance.loadRestriction}`
            : "Add it to the approved movements only if your clinician allows it.",
        ],
        matchedRestrictions: activeRestrictions,
      };
    }
  }

  const matched = activeRestrictions.filter((r) => {
    const slugs = parseSlugs(r.exerciseSlugs);
    const targetsExercise = slugs.length === 0 ? regionMatches(r.region, exercise.category) : slugs.includes(exercise.slug);
    const sideApplies =
      r.side === "bilateral" ||
      (r.side === "left" && exercise.upperBody) ||
      (r.side === "right");
    return targetsExercise && sideApplies;
  });

  if (matched.length === 0) {
    return base;
  }

  const prohibited = matched.some(
    (r) => r.restrictionType === "exercise_ban" || r.restrictionType === "pending_clearance",
  );
  if (prohibited && !(status === "cleared" && matched.every((r) => r.restrictionType !== "pending_clearance"))) {
    return {
      ...base,
      state: status === "cleared" ? "restricted" : "blocked",
      cleared: status === "cleared",
      avoidFailure: true,
      avoidAdvanced: true,
      maxLoadKg: minLoad(matched),
      reasons: matched.map(
        (r) =>
          r.guidance ||
          `${r.side === "left" ? "Left" : r.side === "right" ? "Right" : "Bilateral"} ${r.region.replace(/_/g, " ")} restriction is active.`,
      ),
      matchedRestrictions: matched,
    };
  }

  return {
    ...base,
    state: "restricted",
    cleared: true,
    avoidFailure: true,
    avoidAdvanced: true,
    maxLoadKg: minLoad(matched),
    reasons: matched.map(
      (r) =>
        r.guidance ||
        `${r.side === "left" ? "Left" : r.side === "right" ? "Right" : "Bilateral"} ${r.region.replace(/_/g, " ")} restriction limits this movement.`,
    ),
    matchedRestrictions: matched,
  };
}

function minLoad(restrictions: RestrictionInput[]): number | null {
  const loads = restrictions.map((r) => r.maxLoadKg).filter((v): v is number => typeof v === "number");
  return loads.length ? Math.min(...loads) : null;
}

export function advancedTechniquesPermitted(
  clearance: ClearanceInput,
  restrictions: RestrictionInput[],
  profileEnabled: boolean,
): { allowed: boolean; reason: string } {
  if (!profileEnabled) {
    return { allowed: false, reason: "Advanced techniques are disabled in your program settings." };
  }
  if (clearanceStatus(clearance) !== "cleared") {
    return {
      allowed: false,
      reason: "Advanced intensity techniques stay disabled until full clinician clearance is recorded.",
    };
  }
  if (restrictions.some((r) => r.status === "active" && r.avoidAdvancedTechniques)) {
    return {
      allowed: false,
      reason: "An active medical restriction prohibits advanced techniques.",
    };
  }
  return { allowed: true, reason: "Enabled with clearance on record." };
}

export const CLINICAL_SYMPTOMS = [
  "New or worsening pain during or after exercise",
  "Swelling, heat or redness around the joint",
  "New weakness or loss of grip strength",
  "Numbness, tingling or pins and needles in the arm or hand",
  "A sensation of instability, catching or giving way",
];
