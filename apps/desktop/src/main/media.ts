import { readdir } from "node:fs/promises";
import { basename, extname, join } from "node:path";

export const PHOTO_EXTENSIONS = new Set([
  "jpg", "jpeg", "heic", "heif", "hif", "tif", "tiff", "dng",
  "cr2", "cr3", "crw", "nef", "nrw", "arw", "srf", "sr2", "raf", "rw2", "orf", "pef", "srw", "x3f", "3fr", "iiq",
]);
export const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "m4v", "mxf", "mts", "m2ts", "avi", "crm", "braw"]);

/** Formats that can hold GPS inside the file safely; everything else gets an XMP sidecar. */
export const EMBED_GPS_EXTENSIONS = new Set(["jpg", "jpeg", "heic", "heif", "hif", "tif", "tiff", "dng"]);

export const extensionOf = (path: string): string => extname(path).slice(1).toLowerCase();

export function mediaKind(path: string): "photo" | "video" | null {
  const ext = extensionOf(path);
  if (PHOTO_EXTENSIONS.has(ext)) return "photo";
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  return null;
}

/** Recursively lists media files, skipping hidden folders and Shooty's own `.shooty` folder. */
export async function listMedia(root: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() && mediaKind(entry.name)) out.push(path);
    }
  };
  await walk(root);
  return out.sort();
}

/** Sidecar names next to a file: `IMG_1.xmp` (Lightroom) and `IMG_1.CR3.xmp` (darktable, Capture One). */
export function sidecarCandidates(path: string): string[] {
  const name = basename(path);
  const stem = name.slice(0, name.length - extname(name).length);
  return [`${stem}.xmp`, `${stem}.XMP`, `${name}.xmp`, `${name}.XMP`];
}
