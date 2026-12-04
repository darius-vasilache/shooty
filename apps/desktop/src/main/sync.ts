import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExifTool } from "exiftool-vendored";
import { decodeSyncPayload, unsyncedToPhoneTime, type Report } from "@shooty/core";
import type { FoundSync, ScannedMedia } from "../shared/types.js";
import { extensionOf } from "./media.js";
import { mapLimit } from "./pool.js";

export type QrDecoder = (image: Uint8Array) => Promise<string[]>;

/** Window around a sync recorded on the phone in which photos are checked for the QR code. */
const WINDOW_MS = 20 * 60_000;
/** Also check the first and last shots of every camera, in case its clock is badly off. */
const HEAD = 12;
const TAIL = 6;

interface Candidate extends Pick<ScannedMedia, "id" | "operatorId" | "kind" | "clock" | "captureTime" | "timeBasis"> {}

/**
 * Picks which photos to decode. Decoding is expensive, so instead of every
 * photo we look near the moments the phone says a QR sync happened, plus each
 * camera's first and last shots.
 */
export function syncCandidates<T extends Candidate>(media: readonly T[], reports: Record<string, Report[]>): T[] {
  // A QR code can only be matched against a report, so a shooter without one has nothing to find.
  const photos = media.filter((m) => m.kind === "photo" && (reports[m.operatorId]?.length ?? 0) > 0);
  const chosen = new Set<T>();

  const byClock = new Map<string, T[]>();
  for (const m of photos) byClock.set(m.clock, [...(byClock.get(m.clock) ?? []), m]);
  for (const list of byClock.values()) {
    list.sort((a, b) => a.captureTime - b.captureTime);
    for (const m of [...list.slice(0, HEAD), ...list.slice(-TAIL)]) chosen.add(m);
  }

  for (const m of photos) {
    const operatorReports = reports[m.operatorId] ?? [];
    const utcOffset = operatorReports[0]?.utcOffsetMinutes ?? 0;
    const approx = unsyncedToPhoneTime(m.captureTime, m.timeBasis, utcOffset);
    const near = operatorReports.some((r) =>
      r.syncs.some((s) => s.method === "qr" && Math.abs(s.t - approx) <= WINDOW_MS),
    );
    if (near) chosen.add(m);
  }
  return [...chosen];
}

interface FindSyncsDeps {
  exiftool: ExifTool;
  decodeQr: QrDecoder;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
  /** QR codes already found in a file (unchanged since), and where to keep new finds. */
  qr?: { get(path: string): Promise<string[] | undefined>; set(path: string, texts: string[]): Promise<void> };
}

/** Bytes of an image the QR decoder can read: the JPEG itself, or a preview embedded in RAW/HEIF. */
export async function readDecodableImage(path: string, exiftool: ExifTool): Promise<Uint8Array | null> {
  const ext = extensionOf(path);
  if (ext === "jpg" || ext === "jpeg") return readFile(path);
  const dir = await mkdtemp(join(tmpdir(), "shooty-qr-"));
  try {
    for (const extract of [
      (out: string) => exiftool.extractPreview(path, out),
      (out: string) => exiftool.extractJpgFromRaw(path, out),
      (out: string) => exiftool.extractThumbnail(path, out),
    ]) {
      const out = join(dir, `${Math.random().toString(36).slice(2)}.jpg`);
      try {
        await extract(out);
        return await readFile(out);
      } catch {
        // Try the next embedded image.
      }
    }
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function findSyncs<T extends Candidate & { path: string; cameraLabel: string }>(
  media: readonly T[],
  reports: Record<string, Report[]>,
  { exiftool, decodeQr, onProgress, signal, qr }: FindSyncsDeps,
): Promise<FoundSync[]> {
  const candidates = syncCandidates(media, reports);
  const syncs: FoundSync[] = [];
  onProgress?.(0, candidates.length);
  await mapLimit(
    candidates,
    4,
    async (m) => {
      signal?.throwIfAborted();
      const sessions = new Set((reports[m.operatorId] ?? []).map((r) => r.sessionId));
      try {
        let texts = await qr?.get(m.path);
        if (!texts) {
          const image = await readDecodableImage(m.path, exiftool);
          if (signal?.aborted || !image) return;
          texts = await decodeQr(image);
          await qr?.set(m.path, texts);
        }
        for (const text of texts) {
          const payload = decodeSyncPayload(text);
          if (payload && sessions.has(payload.sessionId)) {
            syncs.push({
              clock: m.clock,
              cameraTime: m.captureTime,
              phoneTime: payload.phoneTime,
              mediaId: m.id,
              cameraLabel: m.cameraLabel,
            });
          }
        }
      } catch {
        // An unreadable image just isn't a sync photo.
      }
    },
    (done) => onProgress?.(done, candidates.length),
  );
  return syncs.sort((a, b) => a.cameraTime - b.cameraTime);
}
