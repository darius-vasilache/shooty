import { createHash } from "node:crypto";
import { basename, dirname } from "node:path";
import type { ExifTool } from "exiftool-vendored";
import type { Report } from "@shooty/core";
import type { FoundSync, OperatorSetup, Progress, ScannedMedia } from "../shared/types.js";
import { findSidecars, listFolder, mediaKind } from "./media.js";
import { cameraIdentity, captureTime, filePosition, hasGps, isPhoneMaker, METADATA_ARGS, photoMetadata, videoDuration, videoTransfer, type RawTags } from "./metadata.js";
import { mapLimit } from "./pool.js";
import { stampOf, type ScanCache } from "./scan-cache.js";
import { findSyncs, type QrDecoder } from "./sync.js";

/** A scanned file with the parts only the main process may see. */
export interface MediaRecord extends ScannedMedia {
  path: string;
  sidecars: string[];
  /** Clips: the HDR curve from the header, so HLG/PQ clips aren't mistaken for log. */
  transfer?: string;
  /** The file's modified time as read: with name and size, it finds the file's preview again. */
  modified?: string;
}

export interface ScanOutput {
  records: MediaRecord[];
  syncs: FoundSync[];
  errors: Array<{ path: string; message: string }>;
}

/** What a file says about itself: the part of a record that can be kept between scans. */
export type FileFacts = Omit<MediaRecord, "id" | "operatorId" | "path" | "fileName" | "sidecars">;

/** A file's id for the session: the same file keeps it across scans, so review edits find it again. */
export const mediaId = (path: string) => `f${createHash("sha1").update(path).digest("hex").slice(0, 16)}`;

export interface ScanDeps {
  exiftool: ExifTool;
  decodeQr: QrDecoder;
  /** Earlier reads: unchanged files aren't read again. */
  cache?: ScanCache<FileFacts>;
  signal?: AbortSignal;
  onProgress?: (progress: Progress) => void;
}

/** Files read at once. Enough to keep every ExifTool process busy while others wait on the network. */
const METADATA_CONCURRENCY = 24;

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export async function scan(
  operators: readonly OperatorSetup[],
  reports: Record<string, Report[]>,
  { exiftool, decodeQr, onProgress, signal, cache }: ScanDeps,
): Promise<ScanOutput> {
  const errors: ScanOutput["errors"] = [];

  onProgress?.({ phase: "listing", done: 0, total: operators.length });
  const files: Array<{ operatorId: string; path: string }> = [];
  const names = new Map<string, Set<string>>();
  const listings = operators.flatMap((operator) => operator.folders.map((folder) => ({ operator, folder })));
  await Promise.all(
    listings.map(async ({ operator, folder }) => {
      try {
        const listing = await listFolder(folder, signal);
        for (const path of listing.media) files.push({ operatorId: operator.id, path });
        for (const [dir, set] of listing.names) names.set(dir, set);
      } catch (error) {
        errors.push({ path: folder, message: message(error) });
      }
    }),
  );
  signal?.throwIfAborted();
  files.sort((a, b) => a.path.localeCompare(b.path));
  // The same folder added twice (or nested folders) must not produce duplicates.
  const unique = [...new Map(files.map((f) => [f.path, f])).values()];

  const total = unique.length;
  onProgress?.({ phase: "metadata", done: 0, total });
  const scanned = await mapLimit(
    unique,
    METADATA_CONCURRENCY,
    async ({ operatorId, path }): Promise<MediaRecord | null> => {
      signal?.throwIfAborted();
      const kind = mediaKind(path)!;
      const own = { id: mediaId(path), operatorId, path, fileName: basename(path), sidecars: findSidecars(path, names.get(dirname(path))) };
      try {
        const stamp = cache ? await stampOf(path) : null;
        const known = stamp ? await cache!.get(path, stamp) : null;
        if (known) return { ...own, ...known.data };
        const tags = (await exiftool.readRaw(path, METADATA_ARGS)) as RawTags;
        const time = captureTime(tags, kind);
        if (!time) throw new Error("no capture time");
        const camera = cameraIdentity(tags);
        const photo = kind === "photo" ? photoMetadata(tags) : undefined;
        const facts: FileFacts = {
          kind,
          ...(photo ? { photo } : {}),
          clock: `${camera.key}:${kind}:${time.basis}`,
          captureTime: time.time,
          timeBasis: time.basis,
          timeSource: time.source,
          cameraLabel: camera.label,
          hasGps: hasGps(tags),
          sizeBytes: typeof tags.FileSize === "number" ? tags.FileSize : 0,
          ...(tags.FileModifyDate !== undefined ? { modified: String(tags.FileModifyDate) } : {}),
          ...(filePosition(tags) ? { position: filePosition(tags)! } : {}),
          ...(isPhoneMaker(tags.Make) && time.basis === "utc" && time.source === "metadata" ? { trustedClock: true } : {}),
          ...(kind === "video" && videoDuration(tags) !== undefined ? { durationSec: videoDuration(tags)! } : {}),
          ...(kind === "video" && videoTransfer(tags) ? { transfer: videoTransfer(tags)! } : {}),
        };
        if (stamp) await cache!.set(path, { ...stamp, data: facts });
        return { ...own, ...facts };
      } catch (error) {
        errors.push({ path, message: message(error) });
        return null;
      }
    },
    (done) => onProgress?.({ phase: "metadata", done, total }),
  );
  signal?.throwIfAborted();
  const records = separateSameModels(
    scanned.filter((r): r is MediaRecord => r !== null),
    new Map(operators.map((o) => [o.id, o.name])),
  );

  const syncs = await findSyncs(records, reports, {
    exiftool,
    decodeQr,
    signal,
    onProgress: (done, totalCandidates) => onProgress?.({ phase: "sync", done, total: totalCandidates }),
    ...(cache
      ? {
          qr: {
            get: async (path: string) => {
              const stamp = await stampOf(path);
              return stamp ? (await cache.get(path, stamp))?.qr : undefined;
            },
            set: (path: string, texts: string[]) => cache.setQr(path, texts),
          },
        }
      : {}),
  });

  if (cache) {
    // Files that are gone (deleted, or moved away) leave the cache of the folders scanned.
    for (const dir of new Set(unique.map((f) => dirname(f.path)))) await cache.prune(dir, names.get(dir) ?? new Set());
    await cache.save();
  }

  return { records, syncs, errors };
}

/**
 * Two team members with the same model, and files that don't say which body took them (no
 * serial, no owner name; some clips): one camera key would mix two clocks. Such a key, met in
 * more than one member's folders, gets the member's name, so each keeps their own camera.
 * Alone, or when only one member has that model, nothing changes.
 */
export function separateSameModels<T extends { clock: string; operatorId: string; cameraLabel: string }>(records: T[], names: ReadonlyMap<string, string>): T[] {
  const body = (clock: string) => clock.split(":").slice(0, -2).join(":");
  const owners = new Map<string, Set<string>>();
  for (const r of records) {
    const key = body(r.clock);
    if (!key.endsWith("#?")) continue;
    (owners.get(key) ?? owners.set(key, new Set()).get(key)!).add(r.operatorId);
  }
  return records.map((r) => {
    const key = body(r.clock);
    if ((owners.get(key)?.size ?? 0) < 2) return r;
    const who = (names.get(r.operatorId) ?? r.operatorId).replace(/[:#]/g, " ").trim();
    return { ...r, clock: `${key.slice(0, -1)}member ${who}${r.clock.slice(key.length)}`, cameraLabel: r.cameraLabel ? `${r.cameraLabel} · ${who}` : r.cameraLabel };
  });
}

/**
 * The camera bodies in a folder (first-start setup: "read my cameras from a card"), from a
 * sample of up to 200 files spread through it: enough to meet every body, quick even on a NAS.
 */
export async function probeCameras(folder: string, exiftool: ExifTool): Promise<Array<{ id: string; label: string; files: number }>> {
  const listing = await listFolder(folder);
  const files = listing.media;
  const step = Math.max(1, Math.floor(files.length / 200));
  const sample = files.filter((_, i) => i % step === 0).slice(0, 200);
  const bodies = new Map<string, { id: string; label: string; files: number }>();
  await mapLimit(sample, METADATA_CONCURRENCY, async (path) => {
    try {
      const camera = cameraIdentity((await exiftool.readRaw(path, ["-fast", "-n", "-Make", "-Model", "-DeviceModelName", "-SerialNumber", "-InternalSerialNumber", "-BodySerialNumber", "-CameraSerialNumber", "-DeviceSerialNo", "-OwnerName", "-Artist"])) as RawTags);
      if (!camera.label) return;
      const known = bodies.get(camera.key);
      bodies.set(camera.key, { id: camera.key, label: camera.label, files: (known?.files ?? 0) + 1 });
    } catch {
      // Unreadable: not a camera we can name.
    }
  });
  return [...bodies.values()].sort((a, b) => b.files - a.files);
}
