"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCalisthenicsOverview } from "@/lib/calisthenics-service";

const confirmSchema = z.object({
  slug: z.string().min(1).max(80),
  track: z.string().min(1).max(40),
  note: z.string().max(280).optional(),
});

/**
 * Record a confirmed rung.
 *
 * The server re-checks three things: the rung is the next one the medical gate
 * allows, the movement is not blocked, and the user ticked the criteria box.
 * A finished workout never writes here on its own.
 */
export async function confirmMilestoneAction(formData: FormData) {
  const user = await requireUser();
  const parsed = confirmSchema.safeParse({
    slug: String(formData.get("slug") ?? ""),
    track: String(formData.get("track") ?? ""),
    note: String(formData.get("note") ?? "") || undefined,
  });
  if (!parsed.success) redirect("/calisthenics?error=invalid");

  const acknowledged = formData.get("acknowledged") === "on";
  if (!acknowledged) redirect(`/calisthenics?error=criteria&track=${encodeURIComponent(parsed.data.track)}`);

  const overview = await getCalisthenicsOverview(user.id);
  const ladder = overview.ladders.find((entry) => entry.key === parsed.data.track);
  if (!ladder) redirect("/calisthenics?error=invalid");

  const rung = ladder.rungs.find((entry) => entry.slug === parsed.data.slug);
  if (!rung) redirect("/calisthenics?error=invalid");
  if (rung.access.state === "blocked") redirect("/calisthenics?error=medical");
  if (rung.status !== "current") redirect(`/calisthenics?error=order&track=${encodeURIComponent(ladder.key)}`);

  await db.calisthenicsMilestone.upsert({
    where: { userId_levelSlug: { userId: user.id, levelSlug: rung.slug } },
    update: {
      status: "confirmed",
      note: parsed.data.note ?? null,
      levelLabel: rung.label,
      trackKey: ladder.key,
      confirmedAt: new Date(),
    },
    create: {
      userId: user.id,
      trackKey: ladder.key,
      levelSlug: rung.slug,
      levelLabel: rung.label,
      status: "confirmed",
      note: parsed.data.note ?? null,
    },
  });

  revalidatePath("/calisthenics");
  revalidatePath("/");
  redirect(`/calisthenics?recorded=${encodeURIComponent(rung.slug)}`);
}

export async function withdrawMilestoneAction(formData: FormData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  if (!slug) redirect("/calisthenics?error=invalid");

  await db.calisthenicsMilestone.updateMany({
    where: { userId: user.id, levelSlug: slug },
    data: { status: "withdrawn" },
  });

  revalidatePath("/calisthenics");
  revalidatePath("/");
  redirect("/calisthenics");
}
