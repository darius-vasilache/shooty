import { existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { ExifTool } from "exiftool-vendored";
import type { Report } from "@shooty/core";
import type { FoundSync, OperatorSetup, Progress, ScannedMedia } from "../shared/types.js";
import { listMedia, mediaKind, sidecarCandidates } from "./media.js";
import { cameraIdentity, captureTime, hasGps, METADATA_ARGS, type RawTags } from "./metadata.js";
import { mapLimit } from "./pool.js";
import { findSyncs, type QrDecoder } from "./sync.js";

/** A scanned file with the parts only the main process may see. */
export interface MediaRecord extends ScannedMedia {
  path: string;
  sidecars: string[];
}

export interface ScanOutput {
  records: MediaRecord[];
  syncs: FoundSync[];
  errors: Array<{ path: string; message: string }>;
}

export interface ScanDeps {
  exiftool: ExifTool;
  decodeQr: QrDecoder;
  onProgress?: (progress: Progress) => void;
}

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export async function scan(
  operators: readonly OperatorSetup[],
  reports: Record<string, Report[]>,
  { exiftool, decodeQr, onProgress }: ScanDeps,
): Promise<ScanOutput> {
  const errors: ScanOutput["errors"] = [];

  onProgress?.({ phase: "listing", done: 0, total: operators.length });
  const files: Array<{ operatorId: string; path: string }> = [];
  for (const operator of operators) {
    for (const folder of operator.folders) {
      try {
        for (const path of await listMedia(folder)) files.push({ operatorId: operator.id, path });
      } catch (error) {
        errors.push({ path: folder, message: message(error) });
      }
    }
  }
  // The same folder added twice (or nested folders) must not produce duplicates.
  const unique = [...new Map(files.map((f) => [f.path, f])).values()];

  const total = unique.length;
  onProgress?.({ phase: "metadata", done: 0, total });
  const scanned = await mapLimit(
    unique,
    16,
    async ({ operatorId, path }, index): Promise<MediaRecord | null> => {
      const kind = mediaKind(path)!;
      try {
        const [tags, info] = await Promise.all([
          exiftool.readRaw(path, METADATA_ARGS) as Promise<RawTags>,
          stat(path),
        ]);
        const time = captureTime(tags, kind);
        if (!time) throw new Error("no capture time");
        const camera = cameraIdentity(tags);
        return {
          id: `m${index + 1}`,
          operatorId,
          path,
          fileName: basename(path),
          kind,
          clock: `${camera.key}:${kind}:${time.basis}`,
          captureTime: time.time,
          timeBasis: time.basis,
          timeSource: time.source,
          cameraLabel: camera.label,
          hasGps: hasGps(tags),
          sizeBytes: info.size,
          sidecars: sidecarCandidates(path)
            .map((name) => join(dirname(path), name))
            .filter((p) => existsSync(p)),
        };
      } catch (error) {
        errors.push({ path, message: message(error) });
        return null;
      }
    },
    (done) => onProgress?.({ phase: "metadata", done, total }),
  );
  const records = scanned.filter((r): r is MediaRecord => r !== null);
  // Case-insensitive file systems can list the same sidecar twice.
  for (const r of records) r.sidecars = [...new Map(r.sidecars.map((s) => [s.toLowerCase(), s])).values()];

  const syncs = await findSyncs(records, reports, {
    exiftool,
    decodeQr,
    onProgress: (done, totalCandidates) => onProgress?.({ phase: "sync", done, total: totalCandidates }),
  });

  return { records, syncs, errors };
}
