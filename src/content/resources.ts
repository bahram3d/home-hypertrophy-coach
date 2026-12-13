export type ResourceSeed = {
  name: string;
  description: string;
  category: string;
  url: string;
  organization: string;
  lastVerified: string; // ISO date
  sortOrder: number;
};

export const RESOURCES: ResourceSeed[] = [
  {
    name: "ACSM Position Stands",
    description:
      "The evidence base behind resistance-training prescription: volume, frequency, intensity, and progression for healthy adults. Start with the resistance training and progression position stands.",
    category: "Programming evidence",
    url: "https://acsm.org/education-resources/pronouncements-scientific-communications/position-stands/",
    organization: "American College of Sports Medicine",
    lastVerified: "2026-12-01",
    sortOrder: 1,
  },
  {
    name: "ACSM Resistance Training Guidelines Update",
    description:
      "The updated resistance-training guidance summarised for practitioners. Use it to sanity-check your own volume and rest choices rather than copying a professional bodybuilder's routine.",
    category: "Programming evidence",
    url: "https://acsm.org/resistance-training-guidelines-update-2026/",
    organization: "American College of Sports Medicine",
    lastVerified: "2026-12-01",
    sortOrder: 2,
  },
  {
    name: "ACE Exercise Library",
    description:
      "Demonstration library with technique cues for hundreds of movements, including many dumbbell and bodyweight variations. Cross-check a movement before you load it.",
    category: "Exercise technique",
    url: "https://www.acefitness.org/resources/everyone/exercise-library/",
    organization: "American Council on Exercise",
    lastVerified: "2026-12-01",
    sortOrder: 3,
  },
  {
    name: "NHS Strength and Resistance Exercise Videos",
    description:
      "Short, accessible video demonstrations of core strength movements, useful for learning the basic patterns the program relies on.",
    category: "Exercise technique",
    url: "https://www.nhs.uk/live-well/exercise/strength-and-resistance/",
    organization: "National Health Service (UK)",
    lastVerified: "2026-12-01",
    sortOrder: 4,
  },
  {
    name: "Canadian 24-Hour Movement Guidelines",
    description:
      "Activity, sedentary-time and sleep guidance. Useful context for why daily steps, sleep and recovery are part of the program rather than extras.",
    category: "Recovery and activity",
    url: "https://www.canada.ca/en/public-health/services/being-active/physical-activity-your-health.html",
    organization: "Government of Canada",
    lastVerified: "2026-12-01",
    sortOrder: 5,
  },
  {
    name: "ACSM Physical Activity Guidelines",
    description:
      "General physical-activity recommendations for adults, including the value of any movement over none and building toward a weekly baseline.",
    category: "Recovery and activity",
    url: "https://acsm.org/education-resources/pronouncements-scientific-communications/position-stands/",
    organization: "American College of Sports Medicine",
    lastVerified: "2026-12-01",
    sortOrder: 6,
  },
];

export const SAFETY_NOTICE =
  "Home Hypertrophy Coach is a personal training log and education tool, not a medical or rehabilitation service. It cannot assess your shoulder, clear you for loading, or diagnose pain. Clearance and restrictions must come from your own clinician, and any new or worsening pain, swelling, weakness, numbness or tingling should stop the affected exercise and prompt appropriate clinical advice.";
