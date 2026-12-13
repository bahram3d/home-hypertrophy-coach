"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActionUser } from "@/lib/auth";
import { savePhoto, MAX_UPLOAD_BYTES } from "@/lib/uploads";
import { toJson } from "@/lib/json";
import { EQUIPMENT_CATEGORIES } from "@/lib/constants";

export type EquipmentActionState = { ok: boolean; error?: string; message?: string };

const schema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Give the equipment a name").max(120),
  category: z.enum(EQUIPMENT_CATEGORIES),
  resistanceValue: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
    z.number().min(0).max(500).nullable(),
  ),
  resistanceUnit: z.enum(["kg", "lb", "level", "unknown"]),
  quantity: z.coerce.number().int().min(1).max(50),
  confirmed: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
  notes: z.string().trim().max(1000).optional(),
  exerciseSlugs: z.array(z.string()).max(80).default([]),
});

export async function saveEquipmentAction(formData: FormData): Promise<EquipmentActionState> {
  const user = await requireActionUser();

  // Parse exercise slugs (checkbox list may be absent).
  const slugs = formData.getAll("exerciseSlugs").map(String);
  const parsed = schema.safeParse({
    ...Object.fromEntries(formData.entries()),
    id: formData.get("id") || undefined,
    exerciseSlugs: slugs,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the equipment details." };
  const data = parsed.data;

  const file = formData.get("photo");
  let photoFileName: string | undefined;
  let photoMimeType: string | undefined;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "Photo must be 8 MB or smaller." };
    try {
      const stored = await savePhoto(file);
      photoFileName = stored.fileName;
      photoMimeType = stored.mimeType;
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Photo upload failed." };
    }
  }

  const existing = data.id ? await db.equipment.findUnique({ where: { id: data.id } }) : null;
  if (data.id && (!existing || existing.userId !== user.id)) return { ok: false, error: "Equipment not found." };

  const payload = {
    name: data.name,
    category: data.category,
    resistanceValue: data.resistanceValue,
    resistanceUnit: data.resistanceUnit,
    quantity: data.quantity,
    confirmed: data.confirmed,
    notes: data.notes || null,
    exercises: toJson(data.exerciseSlugs),
    ...(photoFileName
      ? { photoFileName, photoMimeType }
      : existing
        ? {}
        : { photoFileName: null, photoMimeType: null }),
  };

  if (existing) {
    await db.equipment.update({ where: { id: existing.id }, data: payload });
  } else {
    await db.equipment.create({ data: { userId: user.id, ...payload } });
  }

  revalidatePath("/equipment");
  revalidatePath("/program");
  return { ok: true, message: existing ? "Equipment updated." : "Equipment added." };
}

export async function deleteEquipmentAction(id: string): Promise<EquipmentActionState> {
  const user = await requireActionUser();
  const existing = await db.equipment.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) return { ok: false, error: "Equipment not found." };
  await db.equipment.delete({ where: { id } });
  if (existing.photoFileName) {
    const { unlink } = await import("node:fs/promises");
    const { photoPath } = await import("@/lib/uploads");
    await unlink(photoPath(existing.photoFileName)).catch(() => undefined);
  }
  revalidatePath("/equipment");
  return { ok: true, message: "Equipment removed." };
}

export async function confirmEquipmentAction(id: string, confirmed: boolean): Promise<EquipmentActionState> {
  const user = await requireActionUser();
  const existing = await db.equipment.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) return { ok: false, error: "Equipment not found." };
  await db.equipment.update({ where: { id }, data: { confirmed } });
  revalidatePath("/equipment");
  return { ok: true, message: confirmed ? "Marked as confirmed." : "Marked as unconfirmed." };
}
