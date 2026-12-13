import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { UPPER_BODY_EXERCISES } from "../src/content/exercises-upper";
import { LOWER_BODY_EXERCISES } from "../src/content/exercises-lower";
import { CALISTHENICS_EXERCISES } from "../src/content/exercises-calisthenics";
import type { CalisthenicsSeed } from "../src/content/calisthenics-types";
import { FOODS } from "../src/content/foods";
import { RESOURCES } from "../src/content/resources";
import { createProgramForUser } from "../src/lib/program-builder";
import { toJson } from "../src/lib/json";
import { isUpperBodyCategory } from "../src/lib/medical";
import { waterTargetMl } from "../src/lib/nutrition";

const db = new PrismaClient();
const EXERCISES = [...UPPER_BODY_EXERCISES, ...LOWER_BODY_EXERCISES, ...CALISTHENICS_EXERCISES];

function isCalisthenicsSeed(exercise: (typeof EXERCISES)[number]): exercise is CalisthenicsSeed {
  return "band" in exercise;
}

function disciplineFor(exercise: (typeof EXERCISES)[number]): string {
  if (isCalisthenicsSeed(exercise)) return exercise.discipline ?? "bodyweight";
  if (exercise.equipment.includes("dumbbells")) return "dumbbell";
  if (exercise.equipment.includes("resistance-band")) return "band";
  return "bodyweight";
}

/** Body weight is still load: the calisthenics flag decides the gate, not the category. */
function upperBodyFor(exercise: (typeof EXERCISES)[number]): boolean {
  if (isCalisthenicsSeed(exercise)) {
    return exercise.loadsLeftArm || isUpperBodyCategory(exercise.category);
  }
  return exercise.upperBody ?? isUpperBodyCategory(exercise.category);
}

const ACE_URL = "https://www.acefitness.org/resources/everyone/exercise-library/";
const NHS_URL = "https://www.nhs.uk/live-well/exercise/strength-and-resistance/";

async function seedExercises() {
  for (const exercise of EXERCISES) {
    const data = {
      name: exercise.name,
      category: exercise.category,
      primaryMuscles: toJson(exercise.primary),
      secondaryMuscles: toJson(exercise.secondary ?? []),
      equipment: toJson(exercise.equipment),
      startingPosition: exercise.startingPosition,
      executionSteps: toJson(exercise.steps),
      rangeOfMotion: exercise.rom,
      breathing: exercise.breathing,
      commonMistakes: toJson(exercise.mistakes),
      safetyNotes: exercise.safety,
      easierAlternatives: toJson(exercise.easier),
      harderAlternatives: toJson(exercise.harder),
      recommendedSets: exercise.sets,
      recommendedReps: exercise.reps,
      recommendedRest: exercise.rest,
      tempo: exercise.tempo,
      difficulty: exercise.difficulty,
      pattern: exercise.pattern,
      discipline: disciplineFor(exercise),
      band: isCalisthenicsSeed(exercise) ? exercise.band : null,
      track: isCalisthenicsSeed(exercise) ? exercise.track ?? null : null,
      level: isCalisthenicsSeed(exercise) ? exercise.level ?? null : null,
      equipmentNote: isCalisthenicsSeed(exercise) ? exercise.equipmentNote : null,
      unilateral: exercise.unilateral ?? false,
      upperBody: upperBodyFor(exercise),
      externalName: "ACE Exercise Library — movement demonstrations",
      externalUrl: ACE_URL,
    };
    const row = await db.exercise.upsert({
      where: { slug: exercise.slug },
      update: data,
      create: { slug: exercise.slug, ...data },
    });
    await db.exerciseMedia.deleteMany({ where: { exerciseId: row.id } });
    await db.exerciseMedia.createMany({
      data: [
        {
          exerciseId: row.id,
          type: "schematic",
          viewName: "side",
          caption: "Original schematic: start and end positions with numbered steps and movement arrows.",
          sourceOrg: "Home Hypertrophy Coach",
          attribution: "Original illustration created for this application.",
          embeddable: true,
        },
        {
          exerciseId: row.id,
          type: "external-link",
          url: ACE_URL,
          viewName: "front",
          caption: "External technique reference. Opens the ACE Exercise Library in a new tab.",
          sourceOrg: "American Council on Exercise",
          attribution: "ACE Exercise Library",
          embeddable: false,
        },
        {
          exerciseId: row.id,
          type: "external-link",
          url: NHS_URL,
          viewName: "side",
          caption: "NHS strength and resistance video demonstrations.",
          sourceOrg: "National Health Service (UK)",
          attribution: "NHS Strength and Resistance Exercise Videos",
          embeddable: false,
        },
      ],
    });
  }
}

async function seedFoods() {
  const existing = await db.foodItem.count({ where: { isGlobal: true } });
  if (existing > 0) return;
  await db.foodItem.createMany({
    data: FOODS.map((food) => ({
      name: food.name,
      category: food.category,
      per100g: toJson(food.per100g),
      servingGrams: food.servingGrams,
      servingLabel: food.servingLabel,
      isGlobal: true,
    })),
  });
}

async function seedResources() {
  const existing = await db.educationalResource.count();
  if (existing > 0) return;
  await db.educationalResource.createMany({
    data: RESOURCES.map((resource) => ({
      name: resource.name,
      description: resource.description,
      category: resource.category,
      url: resource.url,
      organization: resource.organization,
      lastVerified: new Date(resource.lastVerified),
      sortOrder: resource.sortOrder,
    })),
  });
}

function dumbbellSlugs() {
  return EXERCISES.filter((e) => e.equipment.includes("dumbbells")).map((e) => e.slug);
}

async function seedDemoUser() {
  const email = "trainee@home.local";
  const password = "Hypertrophy12!";
  const passwordHash = await hashPassword(password);

  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: { email, name: "Home Trainee", passwordHash },
  });

  const existingProfile = await db.userProfile.findUnique({ where: { userId: user.id } });
  if (!existingProfile) {
    await db.userProfile.create({
      data: {
        userId: user.id,
        age: 47,
        sex: "male",
        heightCm: 178,
        startingWeightKg: 78,
        dailyStepBaseline: 3000,
        stepGoal: 3500,
        experience: "experienced_recreational",
        goal: "build_muscle_balanced",
        trainingLocation: "home",
        availableDays: toJson([1, 3, 5, 6]),
        trainingMode: "standard",
        proteinMinG: 130,
        proteinMaxG: 155,
        calorieTarget: 2600,
        carbTargetG: 290,
        fatTargetG: 70,
        waterTargetMl: waterTargetMl(78),
        // The demo profile ships complete: equipment, clearance and program are
        // seeded below, so the wizard would only repeat work already done.
        onboardingCompleted: true,
      },
    });
  }

  const equipmentCount = await db.equipment.count({ where: { userId: user.id } });
  if (equipmentCount === 0) {
    await db.equipment.createMany({
      data: [
        {
          userId: user.id,
          name: "Dumbbells, 12 lb pair",
          category: "dumbbells",
          resistanceValue: 5.44,
          resistanceUnit: "kg",
          quantity: 2,
          confirmed: true,
          notes:
            "Confirmed: one pair, 12 lb (5.4 kg) each. These are fixed-load, so rep progression matters more than load progression.",
          exercises: toJson(dumbbellSlugs()),
        },
        {
          userId: user.id,
          name: "Resistance bands (levels unidentified)",
          category: "resistance_band",
          quantity: 1,
          confirmed: false,
          notes:
            "Exact resistance levels not yet identified. Add each band as its own entry once you can test or read its rating.",
          exercises: toJson(EXERCISES.filter((e) => e.equipment.includes("resistance-band")).map((e) => e.slug)),
        },
        {
          userId: user.id,
          name: "Grey/black weighted equipment (unidentified)",
          category: "other",
          confirmed: false,
          notes:
            "Type and weight unconfirmed. Could be a plate, sandbag, kettlebell or something else — identify it and record the actual weight before use.",
          exercises: toJson([]),
        },
        {
          userId: user.id,
          name: "Blue/black exercise equipment (unidentified)",
          category: "other",
          confirmed: false,
          notes:
            "Type and weight unconfirmed. Photograph it and record what it actually is before programming with it.",
          exercises: toJson([]),
        },
        {
          userId: user.id,
          name: "Sturdy chair or step (household)",
          category: "bench",
          quantity: 1,
          confirmed: false,
          notes:
            "Used for incline push-ups, step-ups and supported rows. Confirm it is stable and cannot slide before loading it.",
          exercises: toJson(
            EXERCISES.filter((e) => e.equipment.includes("chair") || e.equipment.includes("bench")).map((e) => e.slug),
          ),
        },
      ],
    });
  }

  const clearance = await db.medicalClearance.findFirst({ where: { userId: user.id } });
  if (!clearance) {
    await db.medicalClearance.create({
      data: {
        userId: user.id,
        status: "pending",
        approvedMovements: toJson([]),
        loadRestriction: "",
        romRestriction: "",
        otherLimitations:
          "History of left-arm surgery. Complete medical clearance for resistance training has not been confirmed.",
        rehabGuidance: "Follow the rehabilitation guidance provided by your surgical or physiotherapy team.",
        confirmedByUser: false,
      },
    });
  }

  const restrictions = await db.medicalRestriction.count({ where: { userId: user.id } });
  if (restrictions === 0) {
    await db.medicalRestriction.create({
      data: {
        userId: user.id,
        side: "left",
        region: "upper_limb",
        restrictionType: "pending_clearance",
        status: "active",
        exerciseSlugs: toJson([]),
        avoidFailure: true,
        avoidAdvancedTechniques: true,
        guidance:
          "No upper-body resistance loading until a clinician confirms approved movements, loading limits and range-of-motion limits. Pain-free movement is not clearance.",
      },
    });
  }

  const programCount = await db.workoutProgram.count({ where: { userId: user.id } });
  if (programCount === 0) {
    await createProgramForUser(user.id);
  }

  console.log(`Demo account: ${email} / ${password}`);
}

async function main() {
  console.log(`Seeding ${EXERCISES.length} exercises…`);
  await seedExercises();
  await seedFoods();
  await seedResources();
  await seedDemoUser();
  console.log("Seed complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
