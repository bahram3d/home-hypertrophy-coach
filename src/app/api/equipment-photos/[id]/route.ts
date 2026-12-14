import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readPhoto } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await params;
  const item = await db.equipment.findUnique({ where: { id } });
  if (!item || item.userId !== user.id || !item.photoFileName) {
    return new NextResponse("Not found", { status: 404 });
  }

  const stored = await readPhoto(item.photoFileName);
  if (!stored) return new NextResponse("Image file missing", { status: 404 });

  return new NextResponse(stored.data, {
    headers: {
      "Content-Type": item.photoMimeType ?? "image/jpeg",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
