export type UnitSystem = "metric" | "imperial";

export const KG_PER_LB = 0.45359237;
const LBS_PER_KG = 1 / KG_PER_LB;
const CM_PER_IN = 2.54;

export function kgToLb(kg: number) {
  return kg * LBS_PER_KG;
}

export function lbToKg(lb: number) {
  return lb * KG_PER_LB;
}

export function weightUnit(system: UnitSystem) {
  return system === "imperial" ? "lb" : "kg";
}

export function lengthUnit(system: UnitSystem) {
  return system === "imperial" ? "in" : "cm";
}

/** Convert a stored kg value into the user's display unit. */
export function displayWeight(kg: number | null | undefined, system: UnitSystem, digits = 1): number | null {
  if (kg == null || Number.isNaN(kg)) return null;
  const value = system === "imperial" ? kgToLb(kg) : kg;
  return Number(value.toFixed(digits));
}

export function formatWeight(kg: number | null | undefined, system: UnitSystem, digits = 1): string {
  const value = displayWeight(kg, system, digits);
  if (value == null) return "—";
  return `${value} ${weightUnit(system)}`;
}

/** Convert a user-entered weight in their unit into kg for storage. */
export function toKg(input: number | string | null | undefined, system: UnitSystem): number | null {
  if (input === null || input === undefined || input === "") return null;
  const n = typeof input === "string" ? Number(input) : input;
  if (!Number.isFinite(n)) return null;
  return Number((system === "imperial" ? lbToKg(n) : n).toFixed(2));
}

export function displayLength(cm: number | null | undefined, system: UnitSystem, digits = 1): number | null {
  if (cm == null || Number.isNaN(cm)) return null;
  const value = system === "imperial" ? cm / CM_PER_IN : cm;
  return Number(value.toFixed(digits));
}

export function formatLength(cm: number | null | undefined, system: UnitSystem, digits = 1): string {
  const value = displayLength(cm, system, digits);
  if (value == null) return "—";
  return `${value} ${lengthUnit(system)}`;
}

export function toCm(input: number | string | null | undefined, system: UnitSystem): number | null {
  if (input === null || input === undefined || input === "") return null;
  const n = typeof input === "string" ? Number(input) : input;
  if (!Number.isFinite(n)) return null;
  return Number((system === "imperial" ? n * CM_PER_IN : n).toFixed(2));
}

/** Format a resistance-band or unknown-load value without converting an unknown unit. */
export function equipmentLoadLabel(value: number | null, unit: string) {
  if (value == null) return "Level not recorded";
  return `${value} ${unit}`;
}
