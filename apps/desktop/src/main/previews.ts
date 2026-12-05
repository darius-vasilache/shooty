import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { LogProfile } from "@shooty/core";
import { log } from "./log.js";

/**
 * Bump when previews are drawn differently (size, tone mapping), so old ones are made again.
 * It's part of every key: entries from another version are never hit and age out.
 */
export const PREVIEW_VERSION = 1;

/** What identifies a file's content well enough to reuse its preview. */
export interface PreviewIdentity {
  fileName: string;
  sizeBytes: number;
  /** The file's modified time as ExifTool reads it ("2026:06:14 10:03:00+03:00"). */
  modified?: string;
}

/**
 * The cache key. The folder isn't part of it on purpose: moving files keeps name, size and
 * modified time, so the sorted folder opens with its previews ready. Two different files that
 * share all three (name, exact byte size, same second) don't happen in practice.
 */
export function previewKey({ fileName, sizeBytes, modified }: PreviewIdentity): string {
  return createHash("sha1")
    .update(`v${PREVIEW_VERSION}\0${fileName.toLowerCase()}\0${sizeBytes}\0${modified ?? ""}`)
    .digest("hex")
    .slice(0, 32);
}

interface Entry {
  bytes: number;
  /** Last time it was shown (ms), for removing the least recently used first. */
  used: number;
  log?: LogProfile;
  /** Made from a camera JPEG's small thumbnail: drawn again from the photo when there's time. */
  soft?: true;
}

export interface PreviewStats {
  folder: string;
  bytes: number;
  count: number;
}

const INDEX = "index.json";
const SAVE_DELAY_MS = 2_000;

/**
 * Previews kept on disk between sessions: one small JPEG per file plus an index with sizes,
 * last use and what was learned while drawing (the log profile), so nothing is made twice.
 */
export async function openPreviewCache(initialFolder: string, options: { limitBytes: number | null }) {
  let folder = initialFolder;
  let limitBytes = options.limitBytes;
  let entries = new Map<string, Entry>();
  let total = 0;
  let saveTimer: NodeJS.Timeout | undefined;

  const file = (key: string) => join(folder, `${key}.jpg`);

  const load = async () => {
    entries = new Map();
    total = 0;
    await mkdir(folder, { recursive: true });
    try {
      const raw = JSON.parse(await readFile(join(folder, INDEX), "utf8")) as Record<string, Entry>;
      for (const [key, e] of Object.entries(raw)) {
        if (/^[0-9a-f]{32}$/.test(key) && typeof e?.bytes === "number" && typeof e.used === "number") {
          entries.set(key, { bytes: e.bytes, used: e.used, ...(e.log ? { log: e.log } : {}), ...(e.soft ? { soft: true as const } : {}) });
        }
      }
    } catch {
      // No index (first run, or it was lost): rebuild it from the files that are there.
      for (const name of await readdir(folder).catch(() => [] as string[])) {
        const m = /^([0-9a-f]{32})\.jpg$/.exec(name);
        if (!m) continue;
        const s = await stat(join(folder, name)).catch(() => null);
        if (s) entries.set(m[1]!, { bytes: s.size, used: s.mtimeMs });
      }
    }
    for (const e of entries.values()) total += e.bytes;
  };

  const saveNow = async () => {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    try {
      await mkdir(folder, { recursive: true });
      const tmp = join(folder, `${INDEX}.tmp`);
      await writeFile(tmp, JSON.stringify(Object.fromEntries(entries)), "utf8");
      await rename(tmp, join(folder, INDEX));
    } catch (error) {
      log("previews: could not save the index", error);
    }
  };
  const save = () => {
    saveTimer ??= setTimeout(() => void saveNow(), SAVE_DELAY_MS);
  };

  const drop = async (keys: Iterable<string>) => {
    for (const key of keys) {
      const e = entries.get(key);
      if (!e) continue;
      entries.delete(key);
      total -= e.bytes;
      await rm(file(key), { force: true }).catch(() => undefined);
    }
    save();
  };

  /** Removes the least recently used previews until the cache fits its limit (to 90 %, so it doesn't trim on every write). */
  const trim = async () => {
    if (limitBytes === null || total <= limitBytes) return;
    const target = limitBytes * 0.9;
    const oldest = [...entries].sort((a, b) => a[1].used - b[1].used);
    const remove: string[] = [];
    let left = total;
    for (const [key, e] of oldest) {
      if (left <= target) break;
      remove.push(key);
      left -= e.bytes;
    }
    log(`previews: over the limit, removing ${remove.length} least recently used`);
    await drop(remove);
  };

  await load();

  return {
    get folder() {
      return folder;
    },

    async get(key: string): Promise<{ jpeg: Uint8Array; log?: LogProfile; soft?: true } | null> {
      const e = entries.get(key);
      if (!e) return null;
      try {
        const jpeg = await readFile(file(key));
        e.used = Date.now();
        save();
        return { jpeg, ...(e.log ? { log: e.log } : {}), ...(e.soft ? { soft: true as const } : {}) };
      } catch {
        await drop([key]);
        return null;
      }
    },

    async put(key: string, jpeg: Uint8Array, profile?: LogProfile, soft = false): Promise<void> {
      await mkdir(folder, { recursive: true });
      await writeFile(file(key), jpeg);
      const previous = entries.get(key);
      if (previous) total -= previous.bytes;
      entries.set(key, { bytes: jpeg.length, used: Date.now(), ...(profile ? { log: profile } : {}), ...(soft ? { soft: true as const } : {}) });
      total += jpeg.length;
      save();
      await trim();
    },

    remove: drop,

    stats(): PreviewStats {
      return { folder, bytes: total, count: entries.size };
    },

    async setLimit(bytes: number | null): Promise<void> {
      limitBytes = bytes;
      await trim();
    },

    async clear(): Promise<void> {
      clearTimeout(saveTimer);
      saveTimer = undefined;
      for (const key of entries.keys()) await rm(file(key), { force: true }).catch(() => undefined);
      await rm(join(folder, INDEX), { force: true }).catch(() => undefined);
      entries = new Map();
      total = 0;
    },

    /** Moves every preview to another folder (copy, then remove), and uses that folder from now on. */
    async moveTo(next: string, onProgress?: (done: number, total: number) => void): Promise<void> {
      if (next === folder) return;
      await saveNow();
      await mkdir(next, { recursive: true });
      const keys = [...entries.keys()];
      let done = 0;
      for (const key of keys) {
        await copyFile(file(key), join(next, `${key}.jpg`)).catch(() => entries.delete(key));
        onProgress?.(++done, keys.length);
      }
      const old = folder;
      folder = next;
      total = [...entries.values()].reduce((sum, e) => sum + e.bytes, 0);
      await saveNow();
      for (const key of keys) await rm(join(old, `${key}.jpg`), { force: true }).catch(() => undefined);
      await rm(join(old, INDEX), { force: true }).catch(() => undefined);
      log(`previews: moved ${entries.size} from ${old} to ${next}`);
    },

    flush: saveNow,
  };
}

export type PreviewCache = Awaited<ReturnType<typeof openPreviewCache>>;
