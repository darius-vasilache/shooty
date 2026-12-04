import { basename, dirname } from "node:path";
import type { ExifTool } from "exiftool-vendored";
import type { Report } from "@shooty/core";
import type { FoundSync, OperatorSetup, Progress, ScannedMedia } from "../shared/types.js";
import { findSidecars, listFolder, mediaKind } from "./media.js";
import { cameraIdentity, captureTime, filePosition, hasGps, isPhoneMaker, METADATA_ARGS, photoMetadata, videoDuration, videoTransfer, type RawTags } from "./metadata.js";
import { mapLimit } from "./pool.js";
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

export interface ScanDeps {
  exiftool: ExifTool;
  decodeQr: QrDecoder;
  signal?: AbortSignal;
  onProgress?: (progress: Progress) => void;
}

/** Files read at once. Enough to keep every ExifTool process busy while others wait on the network. */
const METADATA_CONCURRENCY = 24;

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export async function scan(
  operators: readonly OperatorSetup[],
  reports: Record<string, Report[]>,
  { exiftool, decodeQr, onProgress, signal }: ScanDeps,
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
    async ({ operatorId, path }, index): Promise<MediaRecord | null> => {
      signal?.throwIfAborted();
      const kind = mediaKind(path)!;
      try {
        const tags = (await exiftool.readRaw(path, METADATA_ARGS)) as RawTags;
        const time = captureTime(tags, kind);
        if (!time) throw new Error("no capture time");
        const camera = cameraIdentity(tags);
        const photo = kind === "photo" ? photoMetadata(tags) : undefined;
        return {
          id: `m${index + 1}`,
          operatorId,
          path,
          fileName: basename(path),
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
          sidecars: findSidecars(path, names.get(dirname(path))),
          ...(filePosition(tags) ? { position: filePosition(tags)! } : {}),
          ...(isPhoneMaker(tags.Make) && time.basis === "utc" && time.source === "metadata" ? { trustedClock: true } : {}),
          ...(kind === "video" && videoDuration(tags) !== undefined ? { durationSec: videoDuration(tags)! } : {}),
          ...(kind === "video" && videoTransfer(tags) ? { transfer: videoTransfer(tags)! } : {}),
        };
      } catch (error) {
        errors.push({ path, message: message(error) });
        return null;
      }
    },
    (done) => onProgress?.({ phase: "metadata", done, total }),
  );
  signal?.throwIfAborted();
  const records = scanned.filter((r): r is MediaRecord => r !== null);

  const syncs = await findSyncs(records, reports, {
    exiftool,
    decodeQr,
    signal,
    onProgress: (done, totalCandidates) => onProgress?.({ phase: "sync", done, total: totalCandidates }),
  });

  return { records, syncs, errors };
}
