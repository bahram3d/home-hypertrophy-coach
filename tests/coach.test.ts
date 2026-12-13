import { describe, expect, it } from "vitest";
import { buildCoachRecommendations, type CoachInput } from "@/lib/coach";

const today = new Date("2026-12-13T08:00:00Z");
const daysAgo = (days: number) => new Date(today.getTime() - days * 86_400_000);

const base: CoachInput = {
  today,
  sessions: [],
  muscles: [],
  measurements: [],
  readiness: { score: 72, label: "Ready" },
  medicalGateOpen: true,
  pendingReason: "Record your clinician's approved movements in Medical & Safety.",
  tracks: [],
  plannedNext: null,
};

describe("coach recommendations", () => {
  it("puts the medical gate first and suppresses the next workout while clearance is pending", () => {
    const result = buildCoachRecommendations({
      ...base,
      medicalGateOpen: false,
      plannedNext: { title: "Chest & Triceps", focus: "Horizontal pressing", muscleGroups: ["Chest"] },
      readiness: { score: 40, label: "Under-recovered" },
    });

    expect(result[0].kind).toBe("medical");
    expect(result[0].tone).toBe("warn");
    expect(result[0].detail).toBe(base.pendingReason);
    expect(result.some((item) => item.kind === "next-workout")).toBe(false);
    expect(result.some((item) => item.kind === "progression")).toBe(false);
    expect(result.length).toBeLessThanOrEqual(5);
  });

  it("warns about recovery when the readiness score is below 50", () => {
    const result = buildCoachRecommendations({
      ...base,
      readiness: { score: 34, label: "Under-recovered" },
    });
    const recovery = result.find((item) => item.kind === "recovery");
    expect(recovery).toBeDefined();
    expect(recovery?.tone).toBe("warn");
    expect(recovery?.detail).toContain("34");
  });

  it("does not warn about recovery at a high readiness score", () => {
    const result = buildCoachRecommendations({ ...base, readiness: { score: 86, label: "Primed" } });
    expect(result.some((item) => item.kind === "recovery")).toBe(false);
  });

  it("reports at most two undertrained muscles", () => {
    const result = buildCoachRecommendations({
      ...base,
      muscles: [
        { muscle: "Chest", setsLast7: 0, setsLast28: 4, lastTrainedAt: daysAgo(12) },
        { muscle: "Lats", setsLast7: 0, setsLast28: 0, lastTrainedAt: null },
        { muscle: "Calves", setsLast7: 0, setsLast28: 2, lastTrainedAt: daysAgo(20) },
      ],
    });
    const volume = result.filter((item) => item.kind === "volume");
    expect(volume).toHaveLength(2);
    expect(volume[0].id).toBe("volume-undertrained-chest");
    expect(volume[1].detail).toContain("never been logged");
  });

  it("ignores a muscle trained within the last ten days", () => {
    const result = buildCoachRecommendations({
      ...base,
      muscles: [{ muscle: "Chest", setsLast7: 0, setsLast28: 6, lastTrainedAt: daysAgo(9) }],
    });
    expect(result.some((item) => item.kind === "volume")).toBe(false);
  });

  it("warns when a muscle has excessive weekly volume", () => {
    const result = buildCoachRecommendations({
      ...base,
      muscles: [{ muscle: "Chest", setsLast7: 21, setsLast28: 40, lastTrainedAt: daysAgo(1) }],
    });
    const warning = result.find((item) => item.kind === "volume");
    expect(warning?.tone).toBe("warn");
    expect(warning?.detail).toContain("21 sets");
  });

  it("reports a measurement change with the real numbers", () => {
    const result = buildCoachRecommendations({
      ...base,
      measurements: [
        { date: daysAgo(28), weightKg: 80, waistCm: 95, chestCm: null, rightArmCm: 35 },
        { date: daysAgo(1), weightKg: 78.5, waistCm: 93, chestCm: null, rightArmCm: 35.6 },
      ],
    });
    const note = result.find((item) => item.kind === "measurement");
    expect(note).toBeDefined();
    expect(note?.tone).toBe("good");
    expect(note?.detail).toContain("80 kg");
    expect(note?.detail).toContain("78.5 kg");
    expect(note?.detail).toContain("35.6 cm");
  });

  it("returns one honest note when there is no data at all", () => {
    const result = buildCoachRecommendations(base);
    expect(result).toHaveLength(1);
    expect(result[0].title).toMatch(/not enough data/i);
    expect(result[0].href).toBe("/progress");
  });

  it("never returns more than five items and never claims a model is used", () => {
    const result = buildCoachRecommendations({
      ...base,
      readiness: { score: 30, label: "Under-recovered" },
      muscles: [
        { muscle: "Chest", setsLast7: 0, setsLast28: 2, lastTrainedAt: daysAgo(14) },
        { muscle: "Lats", setsLast7: 0, setsLast28: 2, lastTrainedAt: null },
        { muscle: "Quads", setsLast7: 22, setsLast28: 40, lastTrainedAt: daysAgo(1) },
      ],
      plannedNext: { title: "Legs & Core", focus: "Squat and hinge", muscleGroups: ["Quadriceps"] },
      tracks: [
        { key: "push-up", title: "Push-up development", currentLabel: "Knee push-up", currentSlug: null, blocked: false },
        { key: "pull-up", title: "Pulling development", currentLabel: "Inverted row", currentSlug: null, blocked: true },
      ],
      measurements: [
        { date: daysAgo(21), weightKg: 80, waistCm: 95, chestCm: null, rightArmCm: 35 },
        { date: daysAgo(2), weightKg: 79, waistCm: 94, chestCm: null, rightArmCm: 35.5 },
      ],
    });

    expect(result).toHaveLength(5);
    expect(result[0].tone).toBe("warn");
    expect(result.some((item) => item.kind === "medical")).toBe(false);
    expect(result.some((item) => item.id === "progression-pull-up")).toBe(false);
    const text = JSON.stringify(result);
    expect(text).not.toContain("AI");
    expect(text).not.toContain("machine learning");
  });
});
