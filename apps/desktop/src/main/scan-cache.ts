import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { log } from "./log.js";

/**
 * What reading a file found, kept between sessions so a folder that was read once opens again
 * without reading its files: each file is only checked (size and modified time, one cheap
 * request even on a network share) and read again only if it changed.
 *
 * One small JSON file per file's folder, named after the folder; entries for files that are
 * gone drop out the next time that folder is scanned.
 */

/** Bump when a scan reads files differently (new tags, new rules), so everything is read again. */
export const SCAN_CACHE_VERSION = 2;

export interface FileStamp {
  size: number;
  mtimeMs: number;
}

export interface CachedRead<T> extends FileStamp {
  /** The parts of the scan record that come from the file itself. */
  data: T;
  /** Text of QR codes found in the image, once it has been looked at. */
  qr?: string[];
}

export async function stampOf(path: string): Promise<FileStamp | null> {
  const s = await stat(path).catch(() => null);
  return s ? { size: s.size, mtimeMs: Math.round(s.mtimeMs) } : null;
}

export function openScanCache<T>(folder: string) {
  const loaded = new Map<string, Map<string, CachedRead<T>>>();
  const touched = new Set<string>();
  const fileFor = (dir: string) => join(folder, `${createHash("sha1").update(dir).digest("hex").slice(0, 24)}.json`);

  const load = async (dir: string) => {
    let entries = loaded.get(dir);
    if (entries) return entries;
    entries = new Map();
    try {
      const raw = JSON.parse(await readFile(fileFor(dir), "utf8")) as { v: number; dir: string; files: Record<string, CachedRead<T>> };
      if (raw.v === SCAN_CACHE_VERSION && raw.dir === dir) for (const [name, e] of Object.entries(raw.files)) entries.set(name, e);
    } catch {
      // Never read before.
    }
    loaded.set(dir, entries);
    return entries;
  };

  const split = (path: string) => {
    const i = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
    return { dir: path.slice(0, i), name: path.slice(i + 1) };
  };

  return {
    /** The earlier read of this file, if it hasn't changed since. */
    async get(path: string, stamp: FileStamp): Promise<CachedRead<T> | null> {
      const { dir, name } = split(path);
      const e = (await load(dir)).get(name);
      return e && e.size === stamp.size && e.mtimeMs === stamp.mtimeMs ? e : null;
    },

    async set(path: string, entry: CachedRead<T>): Promise<void> {
      const { dir, name } = split(path);
      (await load(dir)).set(name, entry);
      touched.add(dir);
    },

    async setQr(path: string, qr: string[]): Promise<void> {
      const { dir, name } = split(path);
      const e = (await load(dir)).get(name);
      if (!e) return;
      e.qr = qr;
      touched.add(dir);
    },

    /** Forgets files of these folders that weren't seen in this scan (deleted or moved). */
    async prune(dir: string, seen: ReadonlySet<string>): Promise<void> {
      const entries = await load(dir);
      for (const name of [...entries.keys()]) {
        if (!seen.has(name)) {
          entries.delete(name);
          touched.add(dir);
        }
      }
    },

    async save(): Promise<void> {
      await mkdir(folder, { recursive: true });
      for (const dir of touched) {
        const entries = loaded.get(dir)!;
        const target = fileFor(dir);
        try {
          if (!entries.size) {
            await rm(target, { force: true });
            continue;
          }
          const tmp = `${target}.tmp`;
          await writeFile(tmp, JSON.stringify({ v: SCAN_CACHE_VERSION, dir, files: Object.fromEntries(entries) }), "utf8");
          await rename(tmp, target);
        } catch (error) {
          log("scan cache: could not save", dir, error);
        }
      }
      touched.clear();
    },

    async clear(): Promise<void> {
      loaded.clear();
      touched.clear();
      await rm(folder, { recursive: true, force: true });
    },
  };
}

export type ScanCache<T> = ReturnType<typeof openScanCache<T>>;
