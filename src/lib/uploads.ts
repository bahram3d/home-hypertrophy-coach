import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

const ALLOWED = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

/**
 * On the hosted app the photos live in a private Vercel Blob store, because a
 * serverless function has no writable disk. Local development keeps using the
 * private folder on disk, so no cloud account is needed to run the app.
 */
function blobToken() {
  return process.env.BLOB_READ_WRITE_TOKEN;
}

export function uploadDir() {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "./data/uploads");
}

function checkedExtension(file: File) {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Only JPEG, PNG or WebP images are accepted.");
  if (file.size <= 0) throw new Error("The image file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Images must be 8 MB or smaller.");
  return ext;
}

/** Stores an uploaded photo and returns a safe generated name. */
export async function savePhoto(file: File): Promise<{ fileName: string; sizeBytes: number; mimeType: string }> {
  const ext = checkedExtension(file);
  const fileName = `${Date.now()}-${randomBytes(8).toString("hex")}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const token = blobToken();

  if (token) {
    await put(fileName, buffer, {
      access: "private",
      contentType: file.type,
      addRandomSuffix: false,
      token,
    });
    return { fileName, sizeBytes: file.size, mimeType: file.type };
  }

  const dir = uploadDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, fileName), buffer, { mode: 0o600 });
  return { fileName, sizeBytes: file.size, mimeType: file.type };
}

/** Reads a stored photo back. The caller must check ownership first. */
export async function readPhoto(fileName: string): Promise<{ data: Uint8Array<ArrayBuffer> } | null> {
  const token = blobToken();

  if (token) {
    try {
      const result = await get(fileName, { access: "private", token });
      if (!result || result.statusCode !== 200) return null;
      const data = new Uint8Array(await new Response(result.stream).arrayBuffer());
      return { data };
    } catch {
      return null;
    }
  }

  try {
    return { data: new Uint8Array(await readFile(photoPath(fileName))) };
  } catch {
    return null;
  }
}

/** Removes a stored photo. A missing file is not an error. */
export async function deletePhoto(fileName: string) {
  const token = blobToken();

  if (token) {
    await del(fileName, { token }).catch(() => undefined);
    return;
  }

  await unlink(photoPath(fileName)).catch(() => undefined);
}

export function photoPath(fileName: string) {
  return path.join(uploadDir(), path.basename(fileName));
}
