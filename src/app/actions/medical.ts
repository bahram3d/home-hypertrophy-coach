"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { toJson } from "@/lib/json";
import { getMedicalContext, advancedFor } from "@/lib/medical-service";
import { RESTRICTION_REGIONS, RESTRICTION_TYPES, SIDES, EXERCISE_CATEGORIES } from "@/lib/constants";

export type MedicalActionState = { ok: boolean; error?: string; message?: string };

const approvedValues = [...EXERCISE_CATEGORIES, "*", "upper_limb", "trunk", "lower_limb"];

const clearanceSchema = z.object({
  status: z.enum(["pending", "cleared", "restricted", "declined"]),
  clinicianName: z.string().trim().max(120).optional(),
  clinicianType: z.string().trim().max(80).optional(),
  approvedAt: z.string().optional(),
  approvedMovements: z.array(z.string()).max(60).default([]),
  loadRestriction: z.string().trim().max(500).optional(),
  romRestriction: z.string().trim().max(500).optional(),
  otherLimitations: z.string().trim().max(1000).optional(),
  rehabGuidance: z.string().trim().max(1500).optional(),
  attest: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
});

export async function saveClearanceAction(formData: FormData): Promise<MedicalActionState> {
  const user = await requireActionUser();
  const approved = formData.getAll("approvedMovements").map(String).filter((value) => approvedValues.includes(value));
  const parsed = clearanceSchema.safeParse({
    ...Object.fromEntries(formData.entries()),
    approvedMovements: approved,
    approvedAt: formData.get("approvedAt") || undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the clearance details." };
  }
  const data = parsed.data;

  if (data.status !== "pending") {
    if (!data.clinicianName) {
      return { ok: false, error: "Record the clinician who provided the clearance." };
    }
    if (!data.attest) {
      return {
        ok: false,
        error: "You must confirm this reflects your clinician's actual written advice. A pain-free day is not clearance.",
      };
    }
    if (data.approvedMovements.length === 0) {
      return { ok: false, error: "Select the movements your clinician has actually approved." };
    }
  }
  if (data.status === "declined" && data.approvedMovements.length > 0) {
    return { ok: false, error: "A declined clearance cannot list approved movements." };
  }

  const approvedDate = data.approvedAt && /^\d{4}-\d{2}-\d{2}$/.test(data.approvedAt) ? new Date(`${data.approvedAt}T00:00:00Z`) : null;

  const existing = await db.medicalClearance.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } });
  const payload = {
    status: data.status,
    clinicianName: data.clinicianName || null,
    clinicianType: data.clinicianType || null,
    approvedAt: data.status === "pending" ? null : approvedDate,
    approvedMovements: toJson(data.approvedMovements),
    loadRestriction: data.loadRestriction ?? "",
    romRestriction: data.romRestriction ?? "",
    otherLimitations: data.otherLimitations ?? "",
    rehabGuidance: data.rehabGuidance ?? "",
    confirmedByUser: data.status !== "pending" && data.attest,
    confirmedAt: data.status !== "pending" && data.attest ? new Date() : null,
  };

  if (existing) {
    await db.medicalClearance.update({ where: { id: existing.id }, data: payload });
  } else {
    await db.medicalClearance.create({ data: { userId: user.id, ...payload } });
  }

  const pendingRestrictions = await db.medicalRestriction.findMany({
    where: { userId: user.id, restrictionType: "pending_clearance", status: "active" },
  });

  if (data.status === "cleared" || data.status === "restricted") {
    // The explicit clearance supersedes the blanket upper-body hold. Specific
    // load/ROM restrictions stay in force.
    await db.medicalRestriction.updateMany({
      where: { userId: user.id, restrictionType: "pending_clearance", status: "active" },
      data: { status: "resolved" },
    });
  } else if (data.status === "pending" || data.status === "declined") {
    if (pendingRestrictions.length === 0) {
      await db.medicalRestriction.create({
        data: {
          userId: user.id,
          side: "left",
          region: "upper_limb",
          restrictionType: "pending_clearance",
          status: "active",
          exerciseSlugs: "[]",
          avoidFailure: true,
          avoidAdvancedTechniques: true,
          guidance: "Upper-body resistance loading is withheld until clinician clearance is recorded.",
        },
      });
    }
    await db.userProfile.updateMany({ where: { userId: user.id }, data: { advancedTechniques: false } });
  }

  revalidatePath("/medical");
  revalidatePath("/program");
  revalidatePath("/tracker");
  revalidatePath("/");
  return { ok: true, message: "Clearance updated." };
}

const restrictionSchema = z.object({
  id: z.string().optional(),
  side: z.enum(SIDES.map((side) => side.value) as [string, ...string[]]),
  region: z.enum(RESTRICTION_REGIONS.map((region) => region.value) as [string, ...string[]]),
  restrictionType: z.enum(RESTRICTION_TYPES.map((type) => type.value) as [string, ...string[]]),
  status: z.enum(["active", "resolved"]),
  maxLoadKg: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
    z.number().min(0).max(500).nullable(),
  ),
  romLimit: z.string().trim().max(500).optional(),
  guidance: z.string().trim().max(1000).optional(),
  avoidFailure: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
  avoidAdvancedTechniques: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
  exerciseSlugs: z.array(z.string()).max(80).default([]),
});

export async function saveRestrictionAction(formData: FormData): Promise<MedicalActionState> {
  const user = await requireActionUser();
  const parsed = restrictionSchema.safeParse({
    ...Object.fromEntries(formData.entries()),
    id: formData.get("id") || undefined,
    exerciseSlugs: formData.getAll("exerciseSlugs").map(String),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the restriction." };
  const data = parsed.data;

  if (data.status === "resolved") {
    const clearance = await db.medicalClearance.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } });
    if (!clearance || (clearance.status !== "cleared" && clearance.status !== "restricted")) {
      return {
        ok: false,
        error: "Record clinician clearance before resolving a restriction. Dismissing a restriction is not the same as being cleared.",
      };
    }
  }

  if (data.exerciseSlugs.length > 0) {
    const valid = await db.exercise.count({ where: { slug: { in: data.exerciseSlugs } } });
    if (valid !== data.exerciseSlugs.length) return { ok: false, error: "One of the selected exercises no longer exists." };
  }

  const payload = {
    side: data.side,
    region: data.region,
    restrictionType: data.restrictionType,
    status: data.status,
    maxLoadKg: data.restrictionType === "load_limit" ? data.maxLoadKg : null,
    romLimit: data.romLimit || null,
    guidance: data.guidance || null,
    avoidFailure: data.avoidFailure,
    avoidAdvancedTechniques: data.avoidAdvancedTechniques,
    exerciseSlugs: toJson(data.exerciseSlugs),
  };

  if (data.id) {
    const existing = await db.medicalRestriction.findUnique({ where: { id: data.id } });
    if (!existing || existing.userId !== user.id) return { ok: false, error: "Restriction not found." };
    await db.medicalRestriction.update({ where: { id: data.id }, data: payload });
  } else {
    await db.medicalRestriction.create({ data: { userId: user.id, ...payload } });
  }

  revalidatePath("/medical");
  revalidatePath("/program");
  revalidatePath("/tracker");
  revalidatePath("/");
  return { ok: true, message: data.id ? "Restriction updated." : "Restriction added." };
}

export async function deleteRestrictionAction(id: string): Promise<MedicalActionState> {
  const user = await requireActionUser();
  const existing = await db.medicalRestriction.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) return { ok: false, error: "Restriction not found." };
  if (existing.restrictionType === "pending_clearance" && existing.status === "active") {
    return {
      ok: false,
      error: "The pending-clearance hold cannot be deleted. Record clinician clearance to remove the gate.",
    };
  }
  await db.medicalRestriction.delete({ where: { id } });
  revalidatePath("/medical");
  revalidatePath("/program");
  revalidatePath("/tracker");
  return { ok: true, message: "Restriction deleted." };
}

export async function setAdvancedTechniquesAction(enabled: boolean): Promise<MedicalActionState> {
  const user = await requireActionUser();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { ok: false, error: "Profile not found." };
  const context = await getMedicalContext(user.id);
  const permission = advancedFor(context, true);
  if (enabled && !permission.allowed) {
    return { ok: false, error: permission.reason };
  }
  await db.userProfile.update({ where: { userId: user.id }, data: { advancedTechniques: enabled } });
  revalidatePath("/medical");
  revalidatePath("/settings");
  revalidatePath("/philosophy");
  return { ok: true, message: enabled ? "Advanced techniques unlocked." : "Advanced techniques disabled." };
}
