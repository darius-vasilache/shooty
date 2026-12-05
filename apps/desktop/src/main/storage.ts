import { existsSync } from "node:fs";
import { cp, mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";
import type { StorageName } from "../shared/types.js";
import { log } from "./log.js";

/**
 * Everything Shooty writes on its own, in one folder with a plain layout:
 *
 *   Shooty/
 *     settings.json
 *     Projects/   recent projects
 *     Previews/   thumbnails and clip frames
 *     Maps/       downloaded regions
 *     Index/      what reading files found, so they aren't read twice
 *     Logs/       main.log
 *     Chromium/   the window's own internals (cache, storage)
 *
 * Any of the first five can live elsewhere (Settings › Advanced). The only things written
 * outside are what belongs with the user's files: the undo journal (.shooty, next to the moved
 * files) and the sidecars and tags they asked for.
 */

export const STORAGE: Record<StorageName, string> = {
  projects: "Projects",
  previews: "Previews",
  maps: "Maps",
  index: "Index",
  logs: "Logs",
};
export const STORAGE_NAMES = Object.keys(STORAGE) as StorageName[];

/** Where each kind of data lives: the user's choice, or its folder inside the app's own. */
export function storagePaths(appData: string, chosen: Partial<Record<StorageName, string>> = {}): Record<StorageName, string> {
  return Object.fromEntries(STORAGE_NAMES.map((name) => [name, chosen[name] || join(appData, STORAGE[name])])) as Record<StorageName, string>;
}

/** Folders of earlier versions, renamed to the layout above (once, at startup). */
export async function migrateLegacy(appData: string, oldLogs: string | null): Promise<void> {
  const legacy: Array<[string, StorageName]> = [
    ["previews", "previews"],
    ["maps", "maps"],
    ["projects", "projects"],
    ["scan-cache", "index"],
  ];
  for (const [old, name] of legacy) {
    const from = join(appData, old);
    const to = join(appData, STORAGE[name]);
    try {
      // Decide by the names really on disk: on Windows and macOS "previews" also "exists" when
      // the folder is already called "Previews" (same folder), and renaming it again at every
      // start fails when a file in it is open (EPERM). Only an entry spelt the old way moves.
      const entries = await readdir(appData);
      if (!entries.includes(old) || entries.includes(STORAGE[name])) continue;
      // "previews" → "Previews" differs only in case: go through a temporary name.
      const tmp = `${from}.moving`;
      await rename(from, tmp);
      await rename(tmp, to);
    } catch (error) {
      log("storage: could not rename", from, error);
    }
  }
  // The window's internals used to sit right here; they now live in "Chromium". Only names
  // Chromium itself makes are removed.
  const CHROMIUM = ["Cache", "Code Cache", "GPUCache", "DawnCache", "DawnGraphiteCache", "DawnWebGPUCache", "Local Storage", "Session Storage", "blob_storage", "Shared Dictionary", "SharedStorage", "SharedStorage-wal", "Network", "Preferences", "Local State", "Trust Tokens", "Trust Tokens-journal", "WebStorage", "shared_proto_db", "VideoDecodeStats", "Network Persistent State", "TransportSecurity", "Cookies", "Cookies-journal", "IndexedDB", "databases", "Service Worker", "Partitions", "DIPS", "DIPS-journal", "Dictionaries", "Extension State", "GPUPersistentCache", "DevToolsActivePort", "declarative_performance_observer.db", "declarative_performance_observer.db-journal", "Crashpad"];
  if (existsSync(join(appData, "Chromium"))) {
    for (const name of CHROMIUM) await rm(join(appData, name), { recursive: true, force: true }).catch(() => undefined);
  }
  // Logs used to live in the system's log folder (on Windows, "logs" right here: the same
  // folder as "Logs" there, so it only gets its new capital).
  const newLogs = join(appData, STORAGE.logs);
  if (oldLogs && existsSync(oldLogs) && !samePath(oldLogs, newLogs)) {
    await moveFolder(oldLogs, newLogs).catch((error: unknown) => log("storage: could not move old logs", error));
  } else if (oldLogs && existsSync(oldLogs) && resolve(oldLogs) !== resolve(newLogs)) {
    const tmp = `${oldLogs}.moving`;
    await rename(oldLogs, tmp).then(() => rename(tmp, newLogs)).catch(() => undefined);
  }
}

/**
 * The same folder? Windows and macOS don't tell "logs" from "Logs" (their usual disks are
 * case-insensitive); Linux does.
 */
export function samePath(a: string, b: string, platform: NodeJS.Platform = process.platform): boolean {
  const x = resolve(a);
  const y = resolve(b);
  return platform === "linux" ? x === y : x.toLowerCase() === y.toLowerCase();
}

/** Total size of a folder, in bytes. */
export async function folderSize(dir: string): Promise<number> {
  let total = 0;
  const walk = async (d: string) => {
    for (const e of await readdir(d, { withFileTypes: true }).catch(() => [])) {
      const p = join(d, e.name);
      if (e.isDirectory()) await walk(p);
      else total += (await stat(p).catch(() => null))?.size ?? 0;
    }
  };
  await walk(dir);
  return total;
}

/** True when `inner` is `outer` or inside it. */
const within = (inner: string, outer: string) => {
  const rel = relative(resolve(outer), resolve(inner));
  return rel === "" || (!rel.startsWith("..") && !rel.startsWith(sep) && !/^[a-z]:/i.test(rel));
};

/**
 * Moves a data folder: copy, then delete the old one, so a failure halfway leaves the original
 * whole. The target is created; if it already has files, they're kept and merged.
 */
export async function moveFolder(from: string, to: string): Promise<void> {
  if (samePath(from, to)) return;
  if (within(to, from)) throw new Error("A folder can't move inside itself");
  await mkdir(to, { recursive: true });
  if (existsSync(from)) {
    await cp(from, to, { recursive: true, force: true, errorOnExist: false });
    await rm(from, { recursive: true, force: true });
  }
  log(`storage: moved ${from} to ${to}`);
}

/** A picked folder becomes `<picked>/<Name>`, unless the user picked a folder already called so. */
export function targetIn(picked: string, name: StorageName): string {
  return basename(picked).toLowerCase() === STORAGE[name].toLowerCase() ? picked : join(picked, STORAGE[name]);
}
