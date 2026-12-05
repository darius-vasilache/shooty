import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile, type FileHandle } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { gunzipSync } from "node:zlib";
import type { MapPack, MapRegion } from "../shared/types.js";
import { log } from "./log.js";
import {
  buildDirectories,
  decompress,
  findEntry,
  HEADER_BYTES,
  readDirectory,
  readHeader,
  ROOT_LIMIT,
  tileRange,
  writeHeader,
  zxyToTileId,
  type Entry,
  type Header,
} from "./pmtiles.js";

/**
 * Region packs: OpenStreetMap vector tiles for one country, cut out of the daily Protomaps
 * planet build and kept on disk. Downloading is the only time Shooty uses the internet, and
 * only when the user asks for a region; showing the map never goes online.
 */

const BUILDS = "https://build-metadata.protomaps.dev/builds.json";
const BUILD_BASE = "https://build.protomaps.com/";
/**
 * How much detail a pack keeps, as the deepest zoom level. MapLibre draws closer zooms from
 * these tiles. Romania: about 205 MB for roads, 365 MB for streets, 650 MB with buildings.
 */
export const MAP_DETAILS = { roads: 12, streets: 13, buildings: 14 } as const;
export type MapDetail = keyof typeof MAP_DETAILS;

/** [west, south, east, north] */
type BBox = [number, number, number, number];

export const REGIONS: ReadonlyArray<MapRegion & { bbox: BBox }> = [
  { id: "ro", name: { en: "Romania", ro: "România" }, bbox: [20.2, 43.6, 29.8, 48.3] },
  { id: "md", name: { en: "Moldova", ro: "Republica Moldova" }, bbox: [26.6, 45.4, 30.2, 48.5] },
  { id: "bg", name: { en: "Bulgaria", ro: "Bulgaria" }, bbox: [22.3, 41.2, 28.7, 44.3] },
  { id: "hu", name: { en: "Hungary", ro: "Ungaria" }, bbox: [16.1, 45.7, 22.9, 48.6] },
  { id: "rs", name: { en: "Serbia", ro: "Serbia" }, bbox: [18.8, 42.2, 23.1, 46.2] },
  { id: "hr", name: { en: "Croatia", ro: "Croația" }, bbox: [13.4, 42.3, 19.5, 46.6] },
  { id: "gr", name: { en: "Greece", ro: "Grecia" }, bbox: [19.3, 34.7, 29.7, 41.8] },
  { id: "tr", name: { en: "Turkey", ro: "Turcia" }, bbox: [25.6, 35.8, 44.9, 42.2] },
  { id: "it", name: { en: "Italy", ro: "Italia" }, bbox: [6.6, 35.4, 18.6, 47.1] },
  { id: "es", name: { en: "Spain", ro: "Spania" }, bbox: [-9.4, 35.9, 4.4, 43.8] },
  { id: "pt", name: { en: "Portugal", ro: "Portugalia" }, bbox: [-9.6, 36.9, -6.1, 42.2] },
  { id: "fr", name: { en: "France", ro: "Franța" }, bbox: [-5.2, 41.3, 9.6, 51.1] },
  { id: "de", name: { en: "Germany", ro: "Germania" }, bbox: [5.8, 47.2, 15.1, 55.1] },
  { id: "at", name: { en: "Austria", ro: "Austria" }, bbox: [9.5, 46.3, 17.2, 49.1] },
  { id: "ch", name: { en: "Switzerland", ro: "Elveția" }, bbox: [5.9, 45.8, 10.5, 47.9] },
  { id: "cz", name: { en: "Czechia", ro: "Cehia" }, bbox: [12.0, 48.5, 18.9, 51.1] },
  { id: "sk", name: { en: "Slovakia", ro: "Slovacia" }, bbox: [16.8, 47.7, 22.6, 49.7] },
  { id: "pl", name: { en: "Poland", ro: "Polonia" }, bbox: [14.1, 49.0, 24.2, 54.9] },
  { id: "ua", name: { en: "Ukraine", ro: "Ucraina" }, bbox: [22.1, 44.3, 40.3, 52.4] },
  { id: "nl", name: { en: "Netherlands", ro: "Țările de Jos" }, bbox: [3.3, 50.7, 7.3, 53.6] },
  { id: "be", name: { en: "Belgium", ro: "Belgia" }, bbox: [2.5, 49.4, 6.5, 51.6] },
  { id: "dk", name: { en: "Denmark", ro: "Danemarca" }, bbox: [8.0, 54.5, 12.7, 57.8] },
  { id: "gb", name: { en: "United Kingdom", ro: "Regatul Unit" }, bbox: [-8.7, 49.8, 1.8, 60.9] },
  { id: "ie", name: { en: "Ireland", ro: "Irlanda" }, bbox: [-10.7, 51.4, -5.9, 55.4] },
];

export interface MapProgress {
  regionId: string;
  phase: "index" | "tiles" | "saving";
  done: number;
  /** Bytes for "tiles", directories for "index". */
  total: number;
}

// ------------------------------------------------------------------ reading over HTTP

type RangeReader = (offset: number, length: number) => Promise<Uint8Array>;
export type Fetch = typeof fetch;

function httpRanges(fetch: Fetch, url: string, signal: AbortSignal): RangeReader {
  return async (offset, length) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(url, { headers: { range: `bytes=${offset}-${offset + length - 1}` }, signal });
        if (response.status !== 206) throw new Error(`HTTP ${response.status} for a range of ${url}`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length !== length) throw new Error(`Short read: ${bytes.length} of ${length} bytes`);
        return bytes;
      } catch (error) {
        if (signal.aborted || attempt >= 4) throw error;
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
      }
    }
  };
}

/** Runs `task` over `items`, `limit` at a time. */
async function each<T>(items: readonly T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) await task(items[next++]!);
    }),
  );
}

// ------------------------------------------------------------------ cutting a region

/** Every tile id a region needs, all zooms, sorted. */
export function regionTileIds(bbox: BBox, maxZoom: number): number[] {
  const ids: number[] = [];
  for (let z = 0; z <= maxZoom; z++) {
    const r = tileRange(z, bbox);
    for (let x = r.minX; x <= r.maxX; x++) for (let y = r.minY; y <= r.maxY; y++) ids.push(zxyToTileId(z, x, y));
  }
  return ids.sort((a, b) => a - b);
}

/** Index of the first id >= value. */
function lowerBound(sorted: readonly number[], value: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid]! < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

interface Wanted {
  tileId: number;
  offset: number;
  length: number;
}

/**
 * Cuts a region out of a remote archive and writes it as a new .pmtiles file. Directories
 * are read only where the region has tiles; tile data is fetched in merged ranges, each
 * distinct tile once (the planet build shares one copy of identical ocean tiles).
 */
export interface RegionPlan {
  header: Header;
  zoom: number;
  wanted: Wanted[];
  /** Each distinct tile once: [source offset, length], by offset. */
  distinct: Array<[number, number]>;
  /** Bytes of tile data to download. */
  total: number;
}

/** Reads only the directories: what a region needs, and how big it is, before any tile is fetched. */
export async function planRegion(
  read: RangeReader,
  bbox: BBox,
  maxZoom: number,
  onProgress: (p: Omit<MapProgress, "regionId">) => void,
  signal: AbortSignal,
): Promise<RegionPlan> {
  const head = await read(0, ROOT_LIMIT);
  const header = readHeader(head);
  const zoom = Math.min(maxZoom, header.maxZoom);
  const ids = regionTileIds(bbox, zoom);
  const root = readDirectory(decompress(head.subarray(header.rootOffset, header.rootOffset + header.rootLength), header.internalCompression));

  // 1. Directories: follow only the leaves that cover some of the region's tiles.
  const wanted: Wanted[] = [];
  let leavesRead = 0;
  let leavesKnown = 0;
  const visit = async (entries: readonly Entry[]): Promise<void> => {
    const leaves: Entry[] = [];
    entries.forEach((e, i) => {
      const end = e.runLength === 0 ? (entries[i + 1]?.tileId ?? Number.MAX_SAFE_INTEGER) : e.tileId + e.runLength;
      let k = lowerBound(ids, e.tileId);
      if (k >= ids.length || ids[k]! >= end) return;
      if (e.runLength === 0) {
        leaves.push(e);
        return;
      }
      for (; k < ids.length && ids[k]! < end; k++) wanted.push({ tileId: ids[k]!, offset: e.offset, length: e.length });
    });
    leavesKnown += leaves.length;
    await each(leaves, 8, async (leaf) => {
      signal.throwIfAborted();
      const raw = await read(header.leafOffset + leaf.offset, leaf.length);
      leavesRead++;
      onProgress({ phase: "index", done: leavesRead, total: leavesKnown });
      await visit(readDirectory(decompress(raw, header.internalCompression)));
    });
  };
  await visit(root);
  wanted.sort((a, b) => a.tileId - b.tileId);
  const distinct = [...new Map(wanted.map((w) => [w.offset, w.length])).entries()].sort((a, b) => a[0] - b[0]);
  const total = distinct.reduce((sum, [, length]) => sum + length, 0);
  return { header, zoom, wanted, distinct, total };
}

export async function extractRegion(
  read: RangeReader,
  bbox: BBox,
  maxZoom: number,
  target: string,
  onProgress: (p: Omit<MapProgress, "regionId">) => void,
  signal: AbortSignal,
): Promise<{ bytes: number; tiles: number }> {
  const { header, zoom, wanted, distinct, total } = await planRegion(read, bbox, maxZoom, onProgress, signal);

  // 2. Tile data: each distinct tile once, adjacent ones fetched together.
  const ranges: Array<{ start: number; end: number; tiles: Array<[number, number]> }> = [];
  for (const [offset, length] of distinct) {
    const last = ranges[ranges.length - 1];
    if (last && offset - last.end <= 64 * 1024 && offset + length - last.start <= 8 * 1024 * 1024) {
      last.end = Math.max(last.end, offset + length);
      last.tiles.push([offset, length]);
    } else ranges.push({ start: offset, end: offset + length, tiles: [[offset, length]] });
  }

  const dataFile = `${target}.data`;
  const out = await open(dataFile, "w");
  const placed = new Map<number, number>();
  let written = 0;
  try {
    // Fetched in parallel, written in order, so the file is laid out like the source (clustered).
    const results = new Map<number, Uint8Array>();
    let nextToWrite = 0;
    let fetched = 0;
    const flush = async () => {
      while (results.has(nextToWrite)) {
        const bytes = results.get(nextToWrite)!;
        results.delete(nextToWrite);
        const range = ranges[nextToWrite]!;
        for (const [offset, length] of range.tiles) {
          const tile = bytes.subarray(offset - range.start, offset - range.start + length);
          await out.write(tile);
          placed.set(offset, written);
          written += length;
        }
        nextToWrite++;
      }
    };
    await each(
      ranges.map((r, i) => [r, i] as const),
      4,
      async ([range, i]) => {
        signal.throwIfAborted();
        const bytes = await read(header.dataOffset + range.start, range.end - range.start);
        results.set(i, bytes);
        fetched += range.tiles.reduce((sum, [, length]) => sum + length, 0);
        onProgress({ phase: "tiles", done: fetched, total });
        await flush();
      },
    );
    await flush();
  } finally {
    await out.close();
  }

  // 3. Directories for the new file, and the file itself: header, root, metadata, leaves, data.
  onProgress({ phase: "saving", done: 0, total: 1 });
  const entries: Entry[] = [];
  for (const w of wanted) {
    const offset = placed.get(w.offset)!;
    const last = entries[entries.length - 1];
    if (last && last.offset === offset && last.tileId + last.runLength === w.tileId) last.runLength++;
    else entries.push({ tileId: w.tileId, offset, length: w.length, runLength: 1 });
  }
  const { root: rootDir, leaves } = buildDirectories(entries);
  const metadata = new TextEncoder().encode(JSON.stringify({ name: "Shooty region", attribution: "© OpenStreetMap contributors", bounds: bbox }));
  const newHeader: Header = {
    ...header,
    rootOffset: HEADER_BYTES,
    rootLength: rootDir.length,
    metadataOffset: HEADER_BYTES + rootDir.length,
    metadataLength: metadata.length,
    leafOffset: HEADER_BYTES + rootDir.length + metadata.length,
    leafLength: leaves.length,
    dataOffset: HEADER_BYTES + rootDir.length + metadata.length + leaves.length,
    dataLength: written,
    addressedTiles: wanted.length,
    tileEntries: entries.length,
    tileContents: distinct.length,
    clustered: true,
    internalCompression: 2,
    minZoom: 0,
    maxZoom: zoom,
    minLon: bbox[0],
    minLat: bbox[1],
    maxLon: bbox[2],
    maxLat: bbox[3],
    centerZoom: Math.min(zoom, 7),
    centerLon: (bbox[0] + bbox[2]) / 2,
    centerLat: (bbox[1] + bbox[3]) / 2,
  };
  const file = createWriteStream(target);
  for (const part of [writeHeader(newHeader), rootDir, metadata, leaves]) file.write(part);
  await pipeline(createReadStream(dataFile), file);
  await rm(dataFile, { force: true });
  return { bytes: newHeader.dataOffset + written, tiles: wanted.length };
}

// ------------------------------------------------------------------ local packs

interface OpenPack {
  file: FileHandle;
  header: Header;
  root: Entry[];
  leaves: Map<number, Entry[]>;
}

/**
 * `fetch` is the app's own network session (Chromium's: the system proxy and certificates),
 * plain Node fetch in tests.
 */
export function createMapStore(folder: string, fetch: Fetch = globalThis.fetch) {
  const opened = new Map<string, Promise<OpenPack>>();
  let active: AbortController | null = null;

  /** The newest planet build, looked up once per run. */
  let latest: Promise<string> | null = null;
  const latestBuild = (signal: AbortSignal) => {
    latest ??= (async () => {
      const builds = (await (await fetch(BUILDS, { signal })).json()) as Array<{ key: string }>;
      const build = builds.map((b) => b.key).filter((k) => /^\d{8}\.pmtiles$/.test(k)).sort().at(-1);
      if (!build) throw new Error("No map build is available");
      return build;
    })();
    latest.catch(() => (latest = null));
    return latest;
  };
  const start = () => {
    active?.abort();
    const controller = new AbortController();
    active = controller;
    return controller;
  };

  const packFile = (id: string) => join(folder, `${id}.pmtiles`);
  const infoFile = (id: string) => join(folder, `${id}.json`);

  const openPack = (id: string): Promise<OpenPack> => {
    let p = opened.get(id);
    if (!p) {
      p = (async () => {
        const file = await open(packFile(id), "r");
        const head = new Uint8Array(ROOT_LIMIT);
        await file.read(head, 0, ROOT_LIMIT, 0);
        const header = readHeader(head);
        const root = readDirectory(decompress(head.subarray(header.rootOffset, header.rootOffset + header.rootLength), header.internalCompression));
        return { file, header, root, leaves: new Map() };
      })();
      p.catch(() => opened.delete(id));
      opened.set(id, p);
    }
    return p;
  };

  const readAt = async (file: FileHandle, offset: number, length: number) => {
    const bytes = new Uint8Array(length);
    await file.read(bytes, 0, length, offset);
    return bytes;
  };

  const close = async (id: string) => {
    const p = opened.get(id);
    opened.delete(id);
    if (p) await (await p.catch(() => null))?.file.close().catch(() => undefined);
  };

  return {
    async list(): Promise<MapPack[]> {
      await mkdir(folder, { recursive: true });
      const packs: MapPack[] = [];
      for (const name of await readdir(folder)) {
        if (!name.endsWith(".json")) continue;
        try {
          const info = JSON.parse(await readFile(join(folder, name), "utf8")) as MapPack;
          const s = await stat(packFile(info.id));
          packs.push({ ...info, bytes: s.size });
        } catch {
          // A half-written pack: ignore it.
        }
      }
      return packs.sort((a, b) => a.id.localeCompare(b.id));
    },

    /** A tile as plain (decompressed) MVT, or null where the pack has none. */
    async tile(id: string, z: number, x: number, y: number): Promise<Uint8Array | null> {
      if (!/^[a-z]{2}$/.test(id)) return null;
      const pack = await openPack(id);
      if (z < pack.header.minZoom || z > pack.header.maxZoom) return null;
      const tileId = zxyToTileId(z, x, y);
      let entries = pack.root;
      for (let depth = 0; depth < 4; depth++) {
        const e = findEntry(entries, tileId);
        if (!e) return null;
        if (e.runLength > 0) {
          const raw = await readAt(pack.file, pack.header.dataOffset + e.offset, e.length);
          return pack.header.tileCompression === 2 ? gunzipSync(raw) : raw;
        }
        let leaf = pack.leaves.get(e.offset);
        if (!leaf) {
          leaf = readDirectory(decompress(await readAt(pack.file, pack.header.leafOffset + e.offset, e.length), pack.header.internalCompression));
          if (pack.leaves.size > 64) pack.leaves.clear();
          pack.leaves.set(e.offset, leaf);
        }
        entries = leaf;
      }
      return null;
    },

    /** Bytes a region would take at this detail: reads only the index (a couple of MB). */
    async estimate(regionId: string, detail: MapDetail): Promise<number> {
      const region = REGIONS.find((r) => r.id === regionId);
      if (!region || !(detail in MAP_DETAILS)) throw new Error("Unknown region");
      const controller = start();
      try {
        const build = await latestBuild(controller.signal);
        const plan = await planRegion(httpRanges(fetch, BUILD_BASE + build, controller.signal), region.bbox, MAP_DETAILS[detail], () => {}, controller.signal);
        return plan.total;
      } finally {
        if (active === controller) active = null;
      }
    },

    async download(regionId: string, detail: MapDetail, onProgress: (p: MapProgress) => void): Promise<MapPack> {
      const region = REGIONS.find((r) => r.id === regionId);
      if (!region || !(detail in MAP_DETAILS)) throw new Error("Unknown region");
      const controller = start();
      await mkdir(folder, { recursive: true });
      const partial = join(folder, `${regionId}.pmtiles.part`);
      try {
        const build = await latestBuild(controller.signal);
        log(`maps: downloading ${regionId} (${detail}) from ${build}`);
        const started = Date.now();
        const result = await extractRegion(
          httpRanges(fetch, BUILD_BASE + build, controller.signal),
          region.bbox,
          MAP_DETAILS[detail],
          partial,
          (p) => onProgress({ regionId, ...p }),
          controller.signal,
        );
        await close(regionId);
        await rename(partial, packFile(regionId));
        const pack: MapPack = { id: regionId, name: region.name, bbox: region.bbox, detail, bytes: result.bytes, build: build.replace(".pmtiles", ""), createdAt: Date.now() };
        await writeFile(infoFile(regionId), JSON.stringify(pack));
        log(`maps: ${regionId} done in ${Date.now() - started} ms`, { bytes: result.bytes, tiles: result.tiles });
        return pack;
      } catch (error) {
        await rm(partial, { force: true });
        await rm(`${partial}.data`, { force: true });
        throw error;
      } finally {
        if (active === controller) active = null;
      }
    },

    cancel(): void {
      active?.abort();
    },

    /** Lets go of every open pack (before its folder moves). */
    async closeAll(): Promise<void> {
      active?.abort();
      for (const id of [...opened.keys()]) await close(id);
    },

    async remove(id: string): Promise<void> {
      if (!/^[a-z]{2}$/.test(id)) return;
      await close(id);
      await rm(packFile(id), { force: true });
      await rm(infoFile(id), { force: true });
    },
  };
}
