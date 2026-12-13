import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { photoPath } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await params;
  const item = await db.equipment.findUnique({ where: { id } });
  if (!item || item.userId !== user.id || !item.photoFileName) {
    return new NextResponse("Not found", { status: 404 });
  }
  try {
    const data = await readFile(photoPath(item.photoFileName));
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": item.photoMimeType ?? "image/jpeg",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Image file missing", { status: 404 });
  }
}
