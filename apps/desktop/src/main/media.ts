import { readdir } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";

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

export interface FolderListing {
  media: string[];
  /** Every file name in each folder that holds media, so sidecars are found without asking the disk again. */
  names: Map<string, Set<string>>;
}

/**
 * Recursively lists media files, skipping hidden folders and Shooty's own `.shooty` folder.
 * One directory read per folder and nothing per file: on a network share (SMB, NFS)
 * every extra request costs milliseconds, times thousands of files.
 */
export async function listFolder(root: string, signal?: AbortSignal): Promise<FolderListing> {
  const media: string[] = [];
  const names = new Map<string, Set<string>>();
  const walk = async (dir: string): Promise<void> => {
    signal?.throwIfAborted();
    const entries = await readdir(dir, { withFileTypes: true });
    const here = new Set<string>();
    const subfolders: string[] = [];
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) subfolders.push(path);
      else if (entry.isFile()) {
        here.add(entry.name);
        if (mediaKind(entry.name)) media.push(path);
      }
    }
    names.set(dir, here);
    // Sibling folders are read in parallel: each read waits on the network, not the CPU.
    await Promise.all(subfolders.map(walk));
  };
  await walk(root);
  return { media: media.sort(), names };
}

export async function listMedia(root: string): Promise<string[]> {
  return (await listFolder(root)).media;
}

/** Sidecars that exist next to `path`, looked up in a listing of its folder (no disk access). */
export function findSidecars(path: string, siblings: ReadonlySet<string> | undefined): string[] {
  if (!siblings) return [];
  const found = new Map<string, string>();
  for (const name of sidecarCandidates(path)) {
    // Case-insensitive file systems list a file once; don't return it twice.
    if (siblings.has(name)) found.set(name.toLowerCase(), join(dirname(path), name));
  }
  return [...found.values()];
}

/** Sidecar names next to a file: `IMG_1.xmp` (Lightroom) and `IMG_1.CR3.xmp` (darktable, Capture One). */
export function sidecarCandidates(path: string): string[] {
  const name = basename(path);
  const stem = name.slice(0, name.length - extname(name).length);
  return [`${stem}.xmp`, `${stem}.XMP`, `${name}.xmp`, `${name}.XMP`];
}
