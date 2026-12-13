"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { dayKeyToDate, parseDayKey } from "@/lib/dates";
import { savePhoto, MAX_UPLOAD_BYTES } from "@/lib/uploads";

export type ProgressActionState = { ok: boolean; error?: string; message?: string };

const optionalNumber = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
  z.number().min(0).max(600).nullable(),
);

const measurementSchema = z.object({
  id: z.string().optional(),
  date: z.string().refine((value) => Boolean(parseDayKey(value)), "Enter a valid date"),
  weightKg: optionalNumber,
  waistCm: optionalNumber,
  chestCm: optionalNumber,
  shouldersCm: optionalNumber,
  leftArmCm: optionalNumber,
  rightArmCm: optionalNumber,
  thighCm: optionalNumber,
  calfCm: optionalNumber,
  notes: z.string().trim().max(1000).optional(),
});

export async function saveMeasurementAction(formData: FormData): Promise<ProgressActionState> {
  const user = await requireActionUser();
  const raw = Object.fromEntries(formData.entries());
  const parsed = measurementSchema.safeParse({ ...raw, id: raw.id || undefined });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the measurement values." };
  }
  const data = parsed.data;
  if (
    data.weightKg == null &&
    data.waistCm == null &&
    data.chestCm == null &&
    data.shouldersCm == null &&
    data.leftArmCm == null &&
    data.rightArmCm == null &&
    data.thighCm == null &&
    data.calfCm == null
  ) {
    return { ok: false, error: "Record at least one measurement." };
  }

  const payload = {
    date: dayKeyToDate(data.date),
    weightKg: data.weightKg,
    waistCm: data.waistCm,
    chestCm: data.chestCm,
    shouldersCm: data.shouldersCm,
    leftArmCm: data.leftArmCm,
    rightArmCm: data.rightArmCm,
    thighCm: data.thighCm,
    calfCm: data.calfCm,
    notes: data.notes || null,
  };

  if (data.id) {
    const existing = await db.bodyMeasurement.findUnique({ where: { id: data.id } });
    if (!existing || existing.userId !== user.id) return { ok: false, error: "Measurement not found." };
    await db.bodyMeasurement.update({ where: { id: data.id }, data: payload });
  } else {
    await db.bodyMeasurement.create({ data: { userId: user.id, ...payload } });
  }

  revalidatePath("/progress");
  revalidatePath("/");
  return { ok: true, message: data.id ? "Measurement updated." : "Measurement added." };
}

export async function deleteMeasurementAction(id: string): Promise<ProgressActionState> {
  const user = await requireActionUser();
  const existing = await db.bodyMeasurement.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) return { ok: false, error: "Measurement not found." };
  await db.bodyMeasurement.delete({ where: { id } });
  revalidatePath("/progress");
  revalidatePath("/");
  return { ok: true, message: "Measurement deleted." };
}

export async function uploadPhotoAction(formData: FormData): Promise<ProgressActionState> {
  const user = await requireActionUser();
  const file = formData.get("photo");
  const dateValue = String(formData.get("date") ?? "");
  const viewName = String(formData.get("viewName") ?? "front");
  const notes = String(formData.get("notes") ?? "").slice(0, 500);

  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image to upload." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "Images must be 8 MB or smaller." };
  if (!["front", "side", "back"].includes(viewName)) return { ok: false, error: "Invalid photo view." };
  if (!parseDayKey(dateValue)) return { ok: false, error: "Choose a valid date." };

  try {
    const stored = await savePhoto(file);
    await db.progressPhoto.create({
      data: {
        userId: user.id,
        date: dayKeyToDate(dateValue),
        fileName: stored.fileName,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        viewName,
        notes: notes || null,
      },
    });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Upload failed." };
  }

  revalidatePath("/progress");
  revalidatePath("/");
  return { ok: true, message: "Photo uploaded privately." };
}

export async function deletePhotoAction(id: string): Promise<ProgressActionState> {
  const user = await requireActionUser();
  const photo = await db.progressPhoto.findUnique({ where: { id } });
  if (!photo || photo.userId !== user.id) return { ok: false, error: "Photo not found." };
  await db.progressPhoto.delete({ where: { id } });
  const { unlink } = await import("node:fs/promises");
  const { photoPath } = await import("@/lib/uploads");
  await unlink(photoPath(photo.fileName)).catch(() => undefined);
  revalidatePath("/progress");
  revalidatePath("/");
  return { ok: true, message: "Photo deleted." };
}
