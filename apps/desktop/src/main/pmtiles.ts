import { gunzipSync, gzipSync } from "node:zlib";

/**
 * Just enough of PMTiles v3 (https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md)
 * to read tiles from a local archive and to write one: region packs are cut out of a
 * Protomaps planet build with HTTP range requests and saved as ordinary .pmtiles files.
 */

export const HEADER_BYTES = 127;
/** The header and root directory must fit in the first 16 KiB. */
export const ROOT_LIMIT = 16_384;

export interface Header {
  rootOffset: number;
  rootLength: number;
  metadataOffset: number;
  metadataLength: number;
  leafOffset: number;
  leafLength: number;
  dataOffset: number;
  dataLength: number;
  addressedTiles: number;
  tileEntries: number;
  tileContents: number;
  clustered: boolean;
  /** 1 none, 2 gzip. */
  internalCompression: number;
  tileCompression: number;
  /** 1 = MVT. */
  tileType: number;
  minZoom: number;
  maxZoom: number;
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
  centerZoom: number;
  centerLon: number;
  centerLat: number;
}

export interface Entry {
  tileId: number;
  offset: number;
  length: number;
  /** 0: points to a leaf directory; n: the same tile for n consecutive ids. */
  runLength: number;
}

// --------------------------------------------------------------------- tile ids

function rotate(n: number, xy: [number, number], rx: number, ry: number): void {
  if (ry === 0) {
    if (rx === 1) {
      xy[0] = n - 1 - xy[0];
      xy[1] = n - 1 - xy[1];
    }
    const t = xy[0];
    xy[0] = xy[1];
    xy[1] = t;
  }
}

/** Position of a tile along the Hilbert curve, counting every tile of lower zooms first. */
export function zxyToTileId(z: number, x: number, y: number): number {
  if (z > 26) throw new Error("zoom too high");
  let acc = (4 ** z - 1) / 3;
  const xy: [number, number] = [x, y];
  for (let s = 2 ** (z - 1); s >= 1; s /= 2) {
    const rx = (xy[0] & s) > 0 ? 1 : 0;
    const ry = (xy[1] & s) > 0 ? 1 : 0;
    acc += s * s * ((3 * rx) ^ ry);
    rotate(s, xy, rx, ry);
  }
  return acc;
}

/** Tiles of zoom `z` that cover a lon/lat box. */
export function tileRange(z: number, [west, south, east, north]: readonly [number, number, number, number]) {
  const n = 2 ** z;
  const x = (lon: number) => Math.min(n - 1, Math.max(0, Math.floor(((lon + 180) / 360) * n)));
  const y = (lat: number) => {
    const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
    return Math.min(n - 1, Math.max(0, Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)));
  };
  return { minX: x(west), maxX: x(east), minY: y(north), maxY: y(south) };
}

// ------------------------------------------------------------------- encoding

const u64 = (view: DataView, at: number) => Number(view.getBigUint64(at, true));

export function readHeader(bytes: Uint8Array): Header {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = new TextDecoder().decode(bytes.subarray(0, 7));
  if (magic !== "PMTiles" || bytes[7] !== 3) throw new Error("Not a PMTiles v3 archive");
  return {
    rootOffset: u64(view, 8),
    rootLength: u64(view, 16),
    metadataOffset: u64(view, 24),
    metadataLength: u64(view, 32),
    leafOffset: u64(view, 40),
    leafLength: u64(view, 48),
    dataOffset: u64(view, 56),
    dataLength: u64(view, 64),
    addressedTiles: u64(view, 72),
    tileEntries: u64(view, 80),
    tileContents: u64(view, 88),
    clustered: bytes[96] === 1,
    internalCompression: bytes[97]!,
    tileCompression: bytes[98]!,
    tileType: bytes[99]!,
    minZoom: bytes[100]!,
    maxZoom: bytes[101]!,
    minLon: view.getInt32(102, true) / 1e7,
    minLat: view.getInt32(106, true) / 1e7,
    maxLon: view.getInt32(110, true) / 1e7,
    maxLat: view.getInt32(114, true) / 1e7,
    centerZoom: bytes[118]!,
    centerLon: view.getInt32(119, true) / 1e7,
    centerLat: view.getInt32(123, true) / 1e7,
  };
}

export function writeHeader(h: Header): Uint8Array {
  const bytes = new Uint8Array(HEADER_BYTES);
  const view = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode("PMTiles"), 0);
  bytes[7] = 3;
  const big = (at: number, n: number) => view.setBigUint64(at, BigInt(n), true);
  big(8, h.rootOffset);
  big(16, h.rootLength);
  big(24, h.metadataOffset);
  big(32, h.metadataLength);
  big(40, h.leafOffset);
  big(48, h.leafLength);
  big(56, h.dataOffset);
  big(64, h.dataLength);
  big(72, h.addressedTiles);
  big(80, h.tileEntries);
  big(88, h.tileContents);
  bytes[96] = h.clustered ? 1 : 0;
  bytes[97] = h.internalCompression;
  bytes[98] = h.tileCompression;
  bytes[99] = h.tileType;
  bytes[100] = h.minZoom;
  bytes[101] = h.maxZoom;
  view.setInt32(102, Math.round(h.minLon * 1e7), true);
  view.setInt32(106, Math.round(h.minLat * 1e7), true);
  view.setInt32(110, Math.round(h.maxLon * 1e7), true);
  view.setInt32(114, Math.round(h.maxLat * 1e7), true);
  bytes[118] = h.centerZoom;
  view.setInt32(119, Math.round(h.centerLon * 1e7), true);
  view.setInt32(123, Math.round(h.centerLat * 1e7), true);
  return bytes;
}

export const decompress = (bytes: Uint8Array, compression: number): Uint8Array => {
  if (compression === 2) return gunzipSync(bytes);
  if (compression === 1 || compression === 0) return bytes;
  throw new Error(`Unsupported compression ${compression}`);
};

export function readDirectory(raw: Uint8Array): Entry[] {
  let pos = 0;
  const varint = () => {
    let result = 0;
    let shift = 1;
    for (;;) {
      const b = raw[pos++];
      if (b === undefined) throw new Error("Truncated directory");
      result += (b & 0x7f) * shift;
      if (b < 0x80) return result;
      shift *= 128;
    }
  };
  const n = varint();
  const entries: Entry[] = Array.from({ length: n }, () => ({ tileId: 0, offset: 0, length: 0, runLength: 0 }));
  let last = 0;
  for (const e of entries) {
    last += varint();
    e.tileId = last;
  }
  for (const e of entries) e.runLength = varint();
  for (const e of entries) e.length = varint();
  entries.forEach((e, i) => {
    const v = varint();
    e.offset = v === 0 && i > 0 ? entries[i - 1]!.offset + entries[i - 1]!.length : v - 1;
  });
  return entries;
}

export function writeDirectory(entries: readonly Entry[]): Uint8Array {
  const out: number[] = [];
  const varint = (n: number) => {
    while (n >= 0x80) {
      out.push((n % 128) | 0x80);
      n = Math.floor(n / 128);
    }
    out.push(n);
  };
  varint(entries.length);
  let last = 0;
  for (const e of entries) {
    varint(e.tileId - last);
    last = e.tileId;
  }
  for (const e of entries) varint(e.runLength);
  for (const e of entries) varint(e.length);
  entries.forEach((e, i) => {
    const prev = entries[i - 1];
    varint(prev && e.offset === prev.offset + prev.length ? 0 : e.offset + 1);
  });
  return Uint8Array.from(out);
}

/** The entry that holds `tileId` in one directory, if any (a tile, a run of tiles, or a leaf). */
export function findEntry(entries: readonly Entry[], tileId: number): Entry | null {
  let lo = 0;
  let hi = entries.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = entries[mid]!.tileId - tileId;
    if (c < 0) lo = mid + 1;
    else if (c > 0) hi = mid - 1;
    else return entries[mid]!;
  }
  if (hi < 0) return null;
  const e = entries[hi]!;
  if (e.runLength === 0) return e;
  return tileId - e.tileId < e.runLength ? e : null;
}

/**
 * Root and leaf directories for these tile entries (sorted by tile id), gzip-compressed.
 * Everything goes in the root when it fits next to the header; otherwise the entries are
 * split into leaves, made bigger until the root of leaf pointers fits.
 */
export function buildDirectories(entries: readonly Entry[]): { root: Uint8Array; leaves: Uint8Array } {
  const gz = (bytes: Uint8Array) => new Uint8Array(gzipSync(bytes));
  const root = gz(writeDirectory(entries));
  if (root.length <= ROOT_LIMIT - HEADER_BYTES) return { root, leaves: new Uint8Array(0) };
  for (let size = 4096; ; size *= 2) {
    const rootEntries: Entry[] = [];
    const parts: Uint8Array[] = [];
    let offset = 0;
    for (let i = 0; i < entries.length; i += size) {
      const leaf = gz(writeDirectory(entries.slice(i, i + size)));
      rootEntries.push({ tileId: entries[i]!.tileId, offset, length: leaf.length, runLength: 0 });
      parts.push(leaf);
      offset += leaf.length;
    }
    const rootDir = gz(writeDirectory(rootEntries));
    if (rootDir.length <= ROOT_LIMIT - HEADER_BYTES) {
      const leaves = new Uint8Array(offset);
      let at = 0;
      for (const p of parts) {
        leaves.set(p, at);
        at += p.length;
      }
      return { root: rootDir, leaves };
    }
  }
}
