import { readFile } from "node:fs/promises";
import type { ExifTool } from "exiftool-vendored";
import { detectLogProfile, type LogProfile } from "@shooty/core";
import { extensionOf } from "./media.js";
import { log } from "./log.js";
import { createHash } from "node:crypto";
import { previewKey, type PreviewCache } from "./previews.js";
import { coverTime, ffmpegPath, videoFrame } from "./video.js";

/** Image bytes (JPEG or PNG) → a JPEG no wider than a tile needs. */
export type Resize = (image: Uint8Array) => Uint8Array | null;
/** Image bytes → JPEG with a log profile turned into Rec.709 for viewing. */
export type ToDisplay = (image: Uint8Array, profile: LogProfile) => Uint8Array | null;

export interface ThumbSource {
  path: string;
  fileName: string;
  sizeBytes: number;
  /** The file's modified time, part of the cache key. */
  modified?: string;
  kind: "photo" | "video";
  cameraLabel: string;
  durationSec?: number;
  /** From the file header; ffmpeg's own reading is used when this is missing. */
  transfer?: string;
  /** Set here once the clip's frame has been read. */
  log?: LogProfile;
}

const JPEG = new Set(["jpg", "jpeg"]);

/** Previews being built at once. More would only queue inside ExifTool and slow the visible ones. */
const CONCURRENCY = 6;
/** Frames shown when scrubbing a clip on hover. */
export const SCRUB_FRAMES = 10;

/** Clip frames at once: each is a 4K decode reading megabytes, maybe over a network share. */
const VIDEO_CONCURRENCY = 2;

/**
 * The smallest embedded image that's still sharp enough for a grid tile, read straight into
 * memory. RAW and HEIF files carry a ~1600 px preview; camera JPEGs carry a 160 px thumbnail,
 * used first so a JPEG on a network share isn't read whole (~10 MB) just to draw a tile.
 */
async function tileSource(path: string, exiftool: ExifTool): Promise<{ image: Uint8Array; soft: boolean } | null> {
  if (JPEG.has(extensionOf(path))) {
    const thumb = await embeddedImage(path, exiftool, ["ThumbnailImage"]);
    if (thumb) return { image: thumb, soft: true };
    const preview = await embeddedImage(path, exiftool, ["PreviewImage"]);
    return { image: preview ?? (await readFile(path)), soft: false };
  }
  const image = await embeddedImage(path, exiftool, ["PreviewImage", "JpgFromRaw", "ThumbnailImage"]);
  return image ? { image, soft: false } : null;
}

/** The first of these embedded images the file carries, read into memory. */
async function embeddedImage(path: string, exiftool: ExifTool, tags: readonly string[]): Promise<Uint8Array | null> {
  for (const tag of tags) {
    try {
      const buffer = await exiftool.extractBinaryTagToBuffer(tag, path);
      if (buffer.length > 0) return buffer;
    } catch {
      // This file doesn't carry that image; try the next one.
    }
  }
  return null;
}

/** Runs at most `limit` tasks at once; waiting tasks start newest first (what the user just scrolled to). */
function newestFirstQueue(limit: number) {
  const waiting: Array<() => void> = [];
  let running = 0;
  let paused = false;
  const next = () => {
    while (!paused && running < limit && waiting.length) {
      running++;
      waiting.pop()!();
    }
  };
  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolvePromise, reject) => {
        waiting.push(() => {
          task()
            .then(resolvePromise, reject)
            .finally(() => {
              running--;
              next();
            });
        });
        next();
      });
    },
    clear(): void {
      waiting.length = 0;
    },
    /** Nothing running or waiting. */
    idle(): boolean {
      return running === 0 && waiting.length === 0;
    },
    /** Paused: what's running finishes, nothing new starts. */
    setPaused(value: boolean): void {
      paused = value;
      next();
    },
  };
}

/**
 * Small JPEG previews for the review grid, kept in the preview cache so a file is only ever
 * drawn once. Requests wait in a queue that serves the newest first: tiles the user just
 * scrolled to come before ones they've passed.
 */
export function createThumbnailer(
  exiftool: ExifTool,
  resize: Resize,
  toDisplay: ToDisplay,
  cache: PreviewCache,
  resizeViewer: Resize = resize,
  /** A tile was drawn again, sharper: the window shows it anew. */
  onSharper: (id: string) => void = () => undefined,
) {
  const pending = new Map<string, Promise<Uint8Array | null>>();
  const viewerPending = new Map<string, Promise<Uint8Array | null>>();
  const photos = newestFirstQueue(CONCURRENCY);
  const clips = newestFirstQueue(VIDEO_CONCURRENCY);
  const viewerPhotos = newestFirstQueue(1);
  let paused = false;

  // Camera JPEGs first show their 160 px thumbnail (a few KB, quick even on a NAS); once
  // nothing else is being drawn, each is drawn again from the photo itself, one at a time.
  const sharpen = new Map<string, ThumbSource>();
  const sharpened = new Set<string>();
  let sharpening = false;
  const sharpenNext = async () => {
    if (sharpening || paused || !photos.idle() || !clips.idle() || !viewerPhotos.idle()) return;
    const next = [...sharpen].pop();
    if (!next) return;
    const [id, media] = next;
    sharpen.delete(id);
    sharpening = true;
    try {
      const tile = resize(await readFile(media.path));
      if (tile) {
        await cache.put(previewKey(media), tile, media.log);
        // Served from memory from now on, like any tile already drawn.
        pending.set(id, Promise.resolve(tile));
        sharpened.add(id);
        onSharper(id);
      }
    } catch (error) {
      log(`preview: could not sharpen ${media.path}`, error);
    } finally {
      sharpening = false;
    }
  };
  const timer = setInterval(() => void sharpenNext(), 250);
  timer.unref?.();

  const build = async (id: string, media: ThumbSource): Promise<Uint8Array | null> => {
    const key = previewKey(media);
    const hit = await cache.get(key);
    if (hit) {
      if (hit.log) media.log = hit.log;
      if (hit.soft && !sharpened.has(id)) sharpen.set(id, media);
      return hit.jpeg;
    }
    let thumb: Uint8Array | null;
    if (media.kind === "video") {
      if (!ffmpegPath()) {
        log("preview: ffmpeg is missing");
        return null;
      }
      const queued = Date.now();
      let ran = 0;
      const frame = await clips.run(async () => {
        ran = Date.now();
        return videoFrame(media.path, coverTime(media.durationSec ?? null)).catch((error: unknown) => {
          log(`preview: ffmpeg failed on ${media.path}`, error);
          return null;
        });
      });
      if (frame) {
        const transfer = media.transfer ?? frame.probe.transfer;
        const profile = detectLogProfile({ make: media.cameraLabel, bitDepth: frame.probe.bitDepth, ...(transfer ? { transfer } : {}) });
        if (profile) media.log = profile;
        thumb = profile ? toDisplay(frame.png, profile) : resize(frame.png);
      } else {
        log(`preview: no frame from ${media.path} (waited ${ran - queued} ms, ffmpeg ${Date.now() - ran} ms); trying the embedded thumbnail`);
        // Canon (and some other) clips carry a small JPEG thumbnail: a few kilobytes to read.
        const embedded = await photos.run(() => embeddedImage(media.path, exiftool, ["ThumbnailImage", "PreviewImage"]));
        thumb = embedded ? resize(embedded) : null;
      }
    } else {
      const source = await photos.run(() => tileSource(media.path, exiftool));
      if (!source) return null;
      thumb = resize(source.image);
      if (thumb && source.soft) {
        await cache.put(key, thumb, media.log, true).catch((error: unknown) => log("previews: could not keep a preview", error));
        if (!sharpened.has(id)) sharpen.set(id, media);
        return thumb;
      }
    }
    if (!thumb) return null;
    await cache.put(key, thumb, media.log).catch((error: unknown) => log("previews: could not keep a preview", error));
    return thumb;
  };

  /**
   * Frame `i` of `SCRUB_FRAMES` across a clip, for scrubbing on hover: taken at the middle of
   * each tenth, smaller than a tile, kept in the preview cache like any preview.
   */
  const buildFrame = async (media: ThumbSource, i: number): Promise<Uint8Array | null> => {
    const key = createHash("sha1").update(`${previewKey(media)}:scrub:${i}`).digest("hex").slice(0, 32);
    const hit = await cache.get(key);
    if (hit) return hit.jpeg;
    if (!ffmpegPath() || !media.durationSec) return null;
    const at = (media.durationSec * (i + 0.5)) / SCRUB_FRAMES;
    const frame = await clips.run(() => videoFrame(media.path, at, 320).catch(() => null));
    if (!frame) return null;
    const thumb = media.log ? toDisplay(frame.png, media.log) : resize(frame.png);
    if (thumb) await cache.put(key, thumb).catch(() => undefined);
    return thumb;
  };

  const buildViewer = (media: ThumbSource): Promise<Uint8Array | null> =>
    viewerPhotos.run(async () => {
      const source = JPEG.has(extensionOf(media.path))
        ? await readFile(media.path)
        : await embeddedImage(media.path, exiftool, ["PreviewImage", "JpgFromRaw", "ThumbnailImage"]);
      return source ? resizeViewer(source) : null;
    });

  return {
    get(id: string, media: ThumbSource): Promise<Uint8Array | null> {
      let p = pending.get(id);
      if (!p) {
        p = build(id, media).catch((error: unknown) => {
          log(`preview failed: ${media.path}`, error);
          return null;
        });
        pending.set(id, p);
      }
      return p;
    },
    getFrame(id: string, media: ThumbSource, i: number): Promise<Uint8Array | null> {
      const k = `${id}#${i}`;
      let p = pending.get(k);
      if (!p) {
        p = buildFrame(media, i).catch((error: unknown) => {
          log(`scrub frame failed: ${media.path}`, error);
          return null;
        });
        pending.set(k, p);
      }
      return p;
    },
    getViewer(id: string, media: ThumbSource): Promise<Uint8Array | null> {
      let p = viewerPending.get(id);
      if (!p) {
        p = buildViewer(media)
          .catch((error: unknown) => {
            log(`photo preview failed: ${media.path}`, error);
            return null;
          })
          .finally(() => viewerPending.delete(id));
        viewerPending.set(id, p);
      }
      return p;
    },
    reset(): void {
      pending.clear();
      viewerPending.clear();
      photos.clear();
      clips.clear();
      viewerPhotos.clear();
      sharpen.clear();
      sharpened.clear();
    },
    /** Replaced by a new scan's: stops the background work. */
    dispose(): void {
      clearInterval(timer);
      this.reset();
    },
    setPaused(value: boolean): void {
      paused = value;
      photos.setPaused(value);
      clips.setPaused(value);
    },
  };
}
