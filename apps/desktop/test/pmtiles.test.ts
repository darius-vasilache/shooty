import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { zxyToTileId as reference } from "pmtiles";
import { afterEach, describe, expect, it } from "vitest";
import { createMapStore, extractRegion, regionTileIds } from "../src/main/maps.js";
import {
  buildDirectories,
  findEntry,
  HEADER_BYTES,
  readDirectory,
  readHeader,
  tileRange,
  writeDirectory,
  writeHeader,
  zxyToTileId,
  type Entry,
  type Header,
} from "../src/main/pmtiles.js";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tempDir = () => {
  const d = mkdtempSync(join(tmpdir(), "shooty-maps-"));
  dirs.push(d);
  return d;
};

describe("PMTiles encoding", () => {
  it("numbers tiles like the reference implementation", () => {
    for (const [z, x, y] of [
      [0, 0, 0],
      [1, 1, 0],
      [5, 17, 11],
      [10, 571, 368],
      [14, 9318, 5917],
      [15, 32767, 0],
    ] as const)
      expect(zxyToTileId(z, x, y)).toBe(reference(z, x, y));
  });

  it("finds the tiles that cover Romania", () => {
    const r = tileRange(7, [20.2, 43.6, 29.8, 48.3]);
    expect(r).toEqual({ minX: 71, maxX: 74, minY: 44, maxY: 46 });
  });

  it("writes and reads directories, runs and leaves included", () => {
    const entries: Entry[] = [
      { tileId: 0, offset: 0, length: 10, runLength: 1 },
      { tileId: 1, offset: 10, length: 5, runLength: 3 },
      { tileId: 7, offset: 0, length: 10, runLength: 1 },
      { tileId: 90_000_000, offset: 15, length: 300, runLength: 1 },
    ];
    expect(readDirectory(writeDirectory(entries))).toEqual(entries);
    expect(findEntry(entries, 2)).toBe(entries[1]);
    expect(findEntry(entries, 5)).toBeNull();
    expect(findEntry(entries, 7)).toBe(entries[2]);

    // Too many entries for the root: they go to leaves, and every one is still found.
    const many: Entry[] = Array.from({ length: 60_000 }, (_, i) => ({ tileId: i * 3, offset: i * 100, length: 100 - (i % 7), runLength: 1 }));
    const { root, leaves } = buildDirectories(many);
    expect(root.length).toBeLessThanOrEqual(16_384 - HEADER_BYTES);
    expect(leaves.length).toBeGreaterThan(0);
    const rootEntries = readDirectory(gunzipSync(root));
    const leaf = findEntry(rootEntries, 3 * 45_000)!;
    expect(leaf.runLength).toBe(0);
    const inLeaf = readDirectory(gunzipSync(leaves.subarray(leaf.offset, leaf.offset + leaf.length)));
    expect(findEntry(inLeaf, 3 * 45_000)).toMatchObject({ offset: 45_000 * 100 });
  });
});

/** A small "planet" (zooms 0–6), each tile's content saying which tile it is. */
function syntheticArchive(): Uint8Array {
  const tiles: Array<{ id: number; data: Uint8Array }> = [];
  const ocean = gzipSync(Buffer.from("ocean"));
  for (let z = 0; z <= 6; z++)
    for (let x = 0; x < 2 ** z; x++)
      for (let y = 0; y < 2 ** z; y++) {
        // Like the real build: identical tiles (open sea) stored once.
        const data = (x + y) % 5 === 0 ? ocean : gzipSync(Buffer.from(`${z}/${x}/${y}`));
        tiles.push({ id: zxyToTileId(z, x, y), data });
      }
  tiles.sort((a, b) => a.id - b.id);
  const parts: Uint8Array[] = [];
  const entries: Entry[] = [];
  let offset = 0;
  let oceanAt = -1;
  for (const t of tiles) {
    const isOcean = t.data === ocean;
    if (isOcean && oceanAt >= 0) {
      entries.push({ tileId: t.id, offset: oceanAt, length: t.data.length, runLength: 1 });
      continue;
    }
    if (isOcean) oceanAt = offset;
    entries.push({ tileId: t.id, offset, length: t.data.length, runLength: 1 });
    parts.push(t.data);
    offset += t.data.length;
  }
  const { root, leaves } = buildDirectories(entries);
  const header: Header = {
    rootOffset: HEADER_BYTES,
    rootLength: root.length,
    metadataOffset: HEADER_BYTES + root.length,
    metadataLength: 0,
    leafOffset: HEADER_BYTES + root.length,
    leafLength: leaves.length,
    dataOffset: HEADER_BYTES + root.length + leaves.length,
    dataLength: offset,
    addressedTiles: tiles.length,
    tileEntries: entries.length,
    tileContents: parts.length,
    clustered: true,
    internalCompression: 2,
    tileCompression: 2,
    tileType: 1,
    minZoom: 0,
    maxZoom: 6,
    minLon: -180,
    minLat: -85,
    maxLon: 180,
    maxLat: 85,
    centerZoom: 0,
    centerLon: 0,
    centerLat: 0,
  };
  return Buffer.concat([writeHeader(header), root, leaves, ...parts]);
}

describe("region packs", () => {
  it("cuts a region out of an archive read by ranges, and serves its tiles", async () => {
    const planet = syntheticArchive();
    expect(readHeader(planet).maxZoom).toBe(6);
    let requests = 0;
    const read = async (offset: number, length: number) => {
      requests++;
      return planet.subarray(offset, Math.min(planet.length, offset + length));
    };
    const folder = tempDir();
    const bbox: [number, number, number, number] = [20.2, 43.6, 29.8, 48.3];
    const result = await extractRegion(read, bbox, 6, join(folder, "ro.pmtiles"), () => {}, new AbortController().signal);
    expect(result.tiles).toBe(regionTileIds(bbox, 6).length);
    expect(result.bytes).toBeLessThan(planet.length / 4);
    writeFileSync(join(folder, "ro.json"), JSON.stringify({ id: "ro", name: { en: "Romania", ro: "România" }, bbox, bytes: 0, build: "test", createdAt: 0 }));

    const store = createMapStore(folder);
    const inside = tileRange(6, bbox);
    const tile = await store.tile("ro", 6, inside.minX, inside.minY);
    const expected = (inside.minX + inside.minY) % 5 === 0 ? "ocean" : `6/${inside.minX}/${inside.minY}`;
    expect(Buffer.from(tile!).toString()).toBe(expected);
    expect(Buffer.from((await store.tile("ro", 0, 0, 0))!).toString()).toBe("ocean");
    // Outside the region: nothing.
    expect(await store.tile("ro", 6, 0, 0)).toBeNull();
    expect((await store.list()).map((p) => p.id)).toEqual(["ro"]);
    await store.remove("ro");
    expect(await store.list()).toEqual([]);
    expect(requests).toBeGreaterThan(1);
  });
});
