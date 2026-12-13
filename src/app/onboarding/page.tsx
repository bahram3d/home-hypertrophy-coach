import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/json";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Set up your training profile" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  if (profile?.onboardingCompleted) redirect("/");

  const equipment = await db.equipment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <OnboardingWizard
          name={user.name}
          defaults={{
            age: profile?.age ?? 47,
            sex: (profile?.sex as "male" | "female" | "other") ?? "male",
            heightCm: profile?.heightCm ?? 178,
            weightKg: profile?.startingWeightKg ?? 78,
            dailySteps: profile?.dailyStepBaseline ?? 3000,
            experience:
              (profile?.experience as "beginner" | "returning" | "experienced_recreational" | "advanced") ??
              "experienced_recreational",
            goal:
              (profile?.goal as
                | "build_muscle_balanced"
                | "recomposition"
                | "fat_loss_muscle_retention"
                | "strength") ?? "build_muscle_balanced",
            availableDays: parseList(profile?.availableDays).map(Number).filter((n) => n >= 1 && n <= 7),
            proteinMinG: profile?.proteinMinG ?? 130,
            proteinMaxG: profile?.proteinMaxG ?? 155,
            calorieTarget: profile?.calorieTarget ?? 2500,
          }}
          initialEquipment={equipment.map((item) => ({
            name: item.name,
            category: item.category,
            confirmed: item.confirmed,
            notes: item.notes ?? "",
          }))}
        />
      </div>
    </main>
  );
}
