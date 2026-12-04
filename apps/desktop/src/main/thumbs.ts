import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExifTool } from "exiftool-vendored";
import { extensionOf } from "./media.js";

export type Resize = (jpeg: Uint8Array) => Uint8Array | null;

const JPEG = new Set(["jpg", "jpeg"]);

/** Previews being built at once. More would only queue inside ExifTool and slow the visible ones. */
const CONCURRENCY = 6;

/**
 * The smallest embedded image that's still sharp enough for a grid tile, read straight into
 * memory. RAW and HEIF files carry a ~1600 px preview; camera JPEGs carry a 160 px thumbnail,
 * used first so a JPEG on a network share isn't read whole (~10 MB) just to draw a tile.
 */
async function tileSource(path: string, exiftool: ExifTool): Promise<Uint8Array | null> {
  const tags = JPEG.has(extensionOf(path)) ? ["ThumbnailImage", "PreviewImage"] : ["PreviewImage", "JpgFromRaw", "ThumbnailImage"];
  for (const tag of tags) {
    try {
      const buffer = await exiftool.extractBinaryTagToBuffer(tag, path);
      if (buffer.length > 0) return buffer;
    } catch {
      // This file doesn't carry that image; try the next one.
    }
  }
  return JPEG.has(extensionOf(path)) ? readFile(path) : null;
}

/**
 * Small JPEG previews for the review grid, cached on disk. Requests wait in a queue that
 * serves the newest first: tiles the user just scrolled to come before ones they've passed.
 */
export function createThumbnailer(exiftool: ExifTool, resize: Resize, cacheDir: string) {
  const pending = new Map<string, Promise<Uint8Array | null>>();
  const queue: Array<() => void> = [];
  let running = 0;

  const next = () => {
    while (running < CONCURRENCY && queue.length) {
      running++;
      queue.pop()!();
    }
  };

  const schedule = <T>(task: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolvePromise, reject) => {
      queue.push(() => {
        task()
          .then(resolvePromise, reject)
          .finally(() => {
            running--;
            next();
          });
      });
      next();
    });

  const build = async (id: string, path: string): Promise<Uint8Array | null> => {
    const cached = join(cacheDir, `${id}.jpg`);
    if (existsSync(cached)) return readFile(cached);
    const source = await schedule(() => tileSource(path, exiftool));
    if (!source) return null;
    const thumb = resize(source);
    if (!thumb) return null;
    await mkdir(cacheDir, { recursive: true });
    await writeFile(cached, thumb);
    return thumb;
  };

  return {
    get(id: string, path: string): Promise<Uint8Array | null> {
      let p = pending.get(id);
      if (!p) {
        p = build(id, path).catch(() => null);
        pending.set(id, p);
      }
      return p;
    },
    reset(): void {
      pending.clear();
      queue.length = 0;
    },
  };
}
