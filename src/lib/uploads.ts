import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function uploadDir() {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "./data/uploads");
}

/** Stores an uploaded physique photo and returns a safe generated file name. */
export async function savePhoto(file: File): Promise<{ fileName: string; sizeBytes: number; mimeType: string }> {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Only JPEG, PNG or WebP images are accepted.");
  if (file.size <= 0) throw new Error("The image file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Images must be 8 MB or smaller.");

  const dir = uploadDir();
  await mkdir(dir, { recursive: true });
  const fileName = `${Date.now()}-${randomBytes(8).toString("hex")}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, fileName), buffer, { mode: 0o600 });
  return { fileName, sizeBytes: file.size, mimeType: file.type };
}

export function photoPath(fileName: string) {
  return path.join(uploadDir(), path.basename(fileName));
}
