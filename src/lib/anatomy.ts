/** Keyword map from exercise muscle names to the interactive anatomy keys. */
export const ANATOMY_KEYWORDS: { key: string; match: string[] }[] = [
  { key: "chest", match: ["chest", "pec"] },
  { key: "front-deltoids", match: ["front delt", "front shoulder", "anterior delt"] },
  { key: "side-deltoids", match: ["side delt", "lateral delt"] },
  { key: "rear-deltoids", match: ["rear delt", "posterior delt", "external rotator"] },
  { key: "biceps", match: ["bicep", "brachial"] },
  { key: "triceps", match: ["tricep"] },
  { key: "forearms", match: ["forearm", "grip", "wrist", "extensor", "flexor"] },
  { key: "upper-back", match: ["mid back", "upper back", "rhomboid"] },
  { key: "lats", match: ["lat"] },
  { key: "traps", match: ["trap"] },
  { key: "abdominals", match: ["abdominal", "core", "hip flexor"] },
  { key: "obliques", match: ["oblique"] },
  { key: "quadriceps", match: ["quad", "adductor"] },
  { key: "hamstrings", match: ["hamstring"] },
  { key: "glutes", match: ["glute"] },
  { key: "calves", match: ["calf", "calves", "ankle"] },
];

export function musclesFor(names: string[]): string[] {
  const keys = new Set<string>();
  for (const name of names) {
    const value = name.toLowerCase();
    for (const entry of ANATOMY_KEYWORDS) {
      if (entry.match.some((keyword) => value.includes(keyword))) keys.add(entry.key);
    }
  }
  return Array.from(keys);
}

/** Coarse training group used by volume counts and the coach rules. */
export function normalizeMuscle(name: string): string {
  const value = name.toLowerCase();
  if (value.includes("delt") || value.includes("shoulder") || value.includes("rotator")) return "Shoulders";
  if (value.includes("lat") || value.includes("back") || value.includes("rhomboid")) return "Back";
  if (value.includes("bicep") || value.includes("brachial")) return "Biceps";
  if (value.includes("tricep")) return "Triceps";
  if (value.includes("forearm") || value.includes("grip") || value.includes("wrist")) return "Forearms";
  if (value.includes("oblique")) return "Core";
  if (value.includes("abdominal") || value.includes("core") || value.includes("hip flexor")) return "Abdominals";
  if (value.includes("quad") || value.includes("adductor")) return "Quadriceps";
  if (value.includes("hamstring")) return "Hamstrings";
  if (value.includes("glute")) return "Glutes";
  if (value.includes("calf") || value.includes("calves") || value.includes("ankle")) return "Calves";
  if (value.includes("chest") || value.includes("pec")) return "Chest";
  return name;
}
