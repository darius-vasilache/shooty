import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExifTool } from "exiftool-vendored";
import { readDecodableImage } from "./sync.js";

export type Resize = (jpeg: Uint8Array) => Uint8Array | null;

/**
 * Small JPEG previews for the review grid, cached on disk. Sources are the
 * file itself (JPEG) or the preview embedded in RAW/HEIF files.
 */
export function createThumbnailer(exiftool: ExifTool, resize: Resize, cacheDir: string) {
  const pending = new Map<string, Promise<Uint8Array | null>>();

  const build = async (id: string, path: string): Promise<Uint8Array | null> => {
    const cached = join(cacheDir, `${id}.jpg`);
    if (existsSync(cached)) return readFile(cached);
    const source = await readDecodableImage(path, exiftool);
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
    },
  };
}
