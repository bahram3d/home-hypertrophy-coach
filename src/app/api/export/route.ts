import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayKey } from "@/lib/dates";

export const dynamic = "force-dynamic";

function csvEscape(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const format = new URL(request.url).searchParams.get("format") ?? "json";

  if (format === "csv") {
    const measurements = await db.bodyMeasurement.findMany({
      where: { userId: user.id },
      orderBy: { date: "asc" },
    });
    const header = [
      "date",
      "weight_kg",
      "waist_cm",
      "chest_cm",
      "shoulders_cm",
      "left_arm_cm",
      "right_arm_cm",
      "thigh_cm",
      "calf_cm",
      "notes",
    ].join(",");
    const rows = measurements.map((row) =>
      [
        dayKey(row.date),
        row.weightKg,
        row.waistCm,
        row.chestCm,
        row.shouldersCm,
        row.leftArmCm,
        row.rightArmCm,
        row.thighCm,
        row.calfCm,
        row.notes,
      ]
        .map(csvEscape)
        .join(","),
    );
    return new NextResponse([header, ...rows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="home-hypertrophy-measurements-${dayKey()}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const [profile, equipment, programs, sessions, measurements, nutrition, activity, recovery, clearance, restrictions, photos, favorites] =
    await Promise.all([
      db.userProfile.findUnique({ where: { userId: user.id } }),
      db.equipment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
      db.workoutProgram.findMany({
        where: { userId: user.id },
        include: {
          phases: true,
          days: { include: { exercises: { include: { exercise: { select: { name: true, slug: true } } } } } },
        },
        orderBy: { createdAt: "asc" },
      }),
      db.workoutSession.findMany({
        where: { userId: user.id },
        include: {
          exercises: {
            include: {
              exercise: { select: { name: true, slug: true } },
              sets: { orderBy: { setNumber: "asc" } },
            },
          },
        },
        orderBy: { startedAt: "asc" },
      }),
      db.bodyMeasurement.findMany({ where: { userId: user.id }, orderBy: { date: "asc" } }),
      db.nutritionEntry.findMany({ where: { userId: user.id }, orderBy: { date: "asc" } }),
      db.dailyActivity.findMany({ where: { userId: user.id }, orderBy: { date: "asc" } }),
      db.recoveryEntry.findMany({ where: { userId: user.id }, orderBy: { date: "asc" } }),
      db.medicalClearance.findMany({ where: { userId: user.id } }),
      db.medicalRestriction.findMany({ where: { userId: user.id } }),
      db.progressPhoto.findMany({
        where: { userId: user.id },
        orderBy: { date: "asc" },
        select: { id: true, date: true, viewName: true, notes: true, mimeType: true, sizeBytes: true },
      }),
      db.exerciseFavorite.findMany({
        where: { userId: user.id },
        include: { exercise: { select: { name: true, slug: true } } },
      }),
    ]);

    const payload = {
    exportedAt: new Date().toISOString(),
    account: { name: user.name, email: user.email },
    profile,
    equipment,
    programs,
    sessions,
    measurements,
    nutrition,
    activity,
    recovery,
    medical: { clearance, restrictions },
    photos,
    favorites: favorites.map((favorite) => favorite.exercise),
    notes: {
      photos: "Photo binaries are intentionally excluded. They remain private to the account and can be downloaded individually.",
      estimates: "No estimated 1RM values are stored for rehabilitation-sensitive exercises.",
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="home-hypertrophy-backup-${dayKey()}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
