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
  const photo = await db.progressPhoto.findUnique({ where: { id } });
  if (!photo || photo.userId !== user.id) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const data = await readFile(photoPath(photo.fileName));
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": photo.mimeType,
        "Content-Length": String(data.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new NextResponse("Image file missing", { status: 404 });
  }
}
