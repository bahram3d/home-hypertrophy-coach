import { describe, expect, it } from "vitest";
import {
  advancedTechniquesPermitted,
  clearanceLabel,
  clearanceStatus,
  evaluateExerciseAccess,
  type RestrictionInput,
} from "@/lib/medical";

const pushUp = { slug: "push-up", category: "Chest", upperBody: true };
const squat = { slug: "bodyweight-squat", category: "Quadriceps", upperBody: false };

const clearance = (overrides: Partial<NonNullable<Parameters<typeof evaluateExerciseAccess>[1]["clearance"]>> = {}) => ({
  status: "cleared",
  approvedMovements: "[]",
  loadRestriction: "",
  romRestriction: "",
  otherLimitations: "",
  ...overrides,
});

const restriction = (overrides: Partial<RestrictionInput> = {}): RestrictionInput => ({
  id: "r1",
  side: "left",
  region: "upper_limb",
  restrictionType: "load_limit",
  status: "active",
  exerciseSlugs: "[]",
  maxLoadKg: null,
  romLimit: null,
  avoidFailure: true,
  avoidAdvancedTechniques: true,
  guidance: null,
  ...overrides,
});

describe("medical clearance", () => {
  it("blocks upper-body loading while clearance is pending", () => {
    const access = evaluateExerciseAccess(pushUp, { clearance: null, restrictions: [] });
    expect(access.state).toBe("blocked");
    expect(access.cleared).toBe(false);
    expect(access.avoidFailure).toBe(true);
    expect(access.avoidAdvanced).toBe(true);
    expect(access.reasons.join(" ")).toMatch(/clinician clearance/i);
  });

  it("blocks upper-body loading when the clinician declined", () => {
    const access = evaluateExerciseAccess(pushUp, { clearance: clearance({ status: "declined" }), restrictions: [] });
    expect(access.state).toBe("blocked");
    expect(access.reasons.join(" ")).toMatch(/has not cleared/i);
  });

  it("treats an unknown status as pending rather than cleared", () => {
    expect(clearanceStatus(clearance({ status: "something-else" }))).toBe("pending");
    expect(clearanceLabel(null)).toBe("Pending clinician clearance");
  });

  it("allows lower-body work at caution while clearance is pending, but still caps effort", () => {
    const access = evaluateExerciseAccess(squat, { clearance: null, restrictions: [] });
    expect(access.state).toBe("caution");
    expect(access.avoidFailure).toBe(true);
    expect(access.avoidAdvanced).toBe(true);
  });

  it("allows an upper-body movement once fully cleared", () => {
    const access = evaluateExerciseAccess(pushUp, { clearance: clearance(), restrictions: [] });
    expect(access.state).toBe("cleared");
    expect(access.cleared).toBe(true);
  });

  it("requires the movement to be on the approved list when clearance is partial", () => {
    const partial = clearance({ status: "restricted", approvedMovements: JSON.stringify(["bodyweight-squat"]) });
    const blocked = evaluateExerciseAccess(pushUp, { clearance: partial, restrictions: [] });
    expect(blocked.state).toBe("blocked");
    expect(blocked.cleared).toBe(false);

    const allowed = evaluateExerciseAccess(squat, { clearance: partial, restrictions: [] });
    expect(allowed.state).toBe("cleared");
  });

  it("allows whole categories or a wildcard on the approved list", () => {
    const byCategory = clearance({ status: "restricted", approvedMovements: JSON.stringify(["Chest"]) });
    expect(evaluateExerciseAccess(pushUp, { clearance: byCategory, restrictions: [] }).state).toBe("cleared");

    const wildcard = clearance({ status: "restricted", approvedMovements: JSON.stringify(["*"]) });
    expect(evaluateExerciseAccess(pushUp, { clearance: wildcard, restrictions: [] }).state).toBe("cleared");
  });

  it("applies a left-side load limit to upper-body exercises", () => {
    const access = evaluateExerciseAccess(pushUp, {
      clearance: clearance(),
      restrictions: [restriction({ maxLoadKg: 5.4 })],
    });
    expect(access.state).toBe("restricted");
    expect(access.maxLoadKg).toBe(5.4);
    expect(access.avoidFailure).toBe(true);
    expect(access.avoidAdvanced).toBe(true);
  });

  it("takes the strictest of several matching load limits", () => {
    const access = evaluateExerciseAccess(pushUp, {
      clearance: clearance(),
      restrictions: [restriction({ maxLoadKg: 6 }), restriction({ id: "r2", maxLoadKg: 3.5 })],
    });
    expect(access.maxLoadKg).toBe(3.5);
  });

  it("ignores inactive restrictions", () => {
    const access = evaluateExerciseAccess(pushUp, {
      clearance: clearance(),
      restrictions: [restriction({ status: "resolved", maxLoadKg: 1 })],
    });
    expect(access.state).toBe("cleared");
    expect(access.maxLoadKg).toBeNull();
  });

  it("hard-blocks an exercise caught by a ban even when cleared", () => {
    const access = evaluateExerciseAccess(pushUp, {
      clearance: clearance(),
      restrictions: [restriction({ restrictionType: "exercise_ban", exerciseSlugs: JSON.stringify(["push-up"]) })],
    });
    expect(access.state).toBe("restricted");
    expect(access.reasons.join(" ")).toMatch(/restriction/i);
  });

  it("scopes slug-targeted restrictions to the named exercise only", () => {
    const access = evaluateExerciseAccess(squat, {
      clearance: clearance(),
      restrictions: [restriction({ exerciseSlugs: JSON.stringify(["push-up"]), side: "bilateral" })],
    });
    expect(access.state).toBe("cleared");
  });

  it("does not permit advanced techniques without full clearance", () => {
    expect(advancedTechniquesPermitted(null, [], true).allowed).toBe(false);
    expect(advancedTechniquesPermitted(clearance({ status: "restricted" }), [], true).allowed).toBe(false);
    expect(advancedTechniquesPermitted(clearance(), [restriction()], true).allowed).toBe(false);
    expect(advancedTechniquesPermitted(clearance(), [], false).allowed).toBe(false);
    expect(advancedTechniquesPermitted(clearance(), [], true).allowed).toBe(true);
  });
});
