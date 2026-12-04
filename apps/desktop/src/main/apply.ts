import { constants, existsSync } from "node:fs";
import { appendFile, copyFile, mkdir, readFile, rename, rmdir, stat, unlink, utimes } from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { ExifTool } from "exiftool-vendored";
import { sanitizeSegment, type LatLon } from "@shooty/core";
import type { ApplyResult, Marks, Progress, UndoResult } from "../shared/types.js";
import { EMBED_GPS_EXTENSIONS, extensionOf } from "./media.js";

/**
 * Moving files is the one dangerous thing Shooty does, so every step is
 * appended to a journal (JSON Lines) *as it happens*. Undo replays the
 * journal backwards; a crash half-way still leaves a usable journal.
 */
export type JournalEntry =
  | { type: "header"; version: 1; createdAt: string; destination: string }
  | { type: "mkdir"; path: string }
  | { type: "move"; from: string; to: string }
  | { type: "sidecar-created"; path: string }
  | { type: "gps-written"; path: string }
  /** XMP tags written, with what they held before (null: absent), so undo can put them back. */
  | { type: "tags-written"; path: string; previous: Record<string, string | number | null> }
  | { type: "undone"; at: string };

export interface PlannedMove {
  source: string;
  sidecars: string[];
  segments: string[];
  /** A new name without extension (the extension is kept); sidecars follow it. Undo restores the old one. */
  rename?: string;
  /** Only set when the file has no GPS and the user asked to write it. */
  gps?: LatLon;
  marks?: Marks;
}

export interface ApplyDeps {
  exiftool: ExifTool;
  onProgress?: (progress: Progress) => void;
  now?: () => Date;
}

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Segments come from the renderer: re-sanitize them and refuse anything that escapes the destination. */
export function safeTargetDir(destination: string, segments: readonly string[]): string {
  const clean = segments.map(sanitizeSegment).filter((s) => s.length > 0 && s !== "." && s !== "..");
  const target = resolve(destination, ...clean);
  const rel = relative(resolve(destination), target);
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error("Target escapes the destination folder");
  return target;
}

/** `IMG_1.CR3` → `IMG_1 (2).CR3` while the name is taken. */
export function uniquePath(dir: string, name: string, taken: (path: string) => boolean = existsSync): string {
  const ext = extname(name);
  const stem = name.slice(0, name.length - ext.length);
  let candidate = join(dir, name);
  for (let n = 2; taken(candidate); n++) candidate = join(dir, `${stem} (${n})${ext}`);
  return candidate;
}

/** Rename, or copy + verify + delete when crossing drives. Never overwrites. */
export async function moveFile(from: string, to: string): Promise<void> {
  if (existsSync(to)) throw new Error(`Refusing to overwrite ${to}`);
  try {
    await rename(from, to);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
    const before = await stat(from);
    await copyFile(from, to, constants.COPYFILE_EXCL);
    const after = await stat(to);
    if (after.size !== before.size) {
      await unlink(to);
      throw new Error(`Copy of ${from} is incomplete`);
    }
    await utimes(to, before.atime, before.mtime);
    await unlink(from);
  }
}

const stemOf = (path: string): string => basename(path, extname(path));

/** The new path of a sidecar when its media file is renamed from `oldStem` to `newStem`. */
function sidecarTarget(sidecar: string, oldName: string, newName: string, dir: string): string {
  const name = basename(sidecar);
  if (name.startsWith(`${oldName}.`)) return join(dir, `${newName}${name.slice(oldName.length)}`);
  return join(dir, `${stemOf(newName)}${name.slice(stemOf(oldName).length)}`);
}

async function ensureDir(dir: string, log: (e: JournalEntry) => Promise<void>): Promise<void> {
  const missing: string[] = [];
  for (let d = dir; !existsSync(d); d = dirname(d)) missing.unshift(d);
  for (const d of missing) {
    await mkdir(d);
    await log({ type: "mkdir", path: d });
  }
}

/** Marks as XMP tags, group-qualified so ExifTool doesn't write EXIF:Rating instead. */
function markTags(marks: Marks): Record<string, string | number> {
  const tags: Record<string, string | number> = {};
  if (marks.reject) tags["XMP-xmp:Rating"] = -1;
  else if (marks.rating !== undefined) tags["XMP-xmp:Rating"] = marks.rating;
  if (marks.label) tags["XMP-xmp:Label"] = marks.label;
  if (marks.pick) tags["XMP-xmpDM:Good"] = "True";
  else if (marks.reject) tags["XMP-xmpDM:Good"] = "False";
  return tags;
}

const gpsTags = ({ lat, lon }: LatLon) => ({
  GPSLatitude: Math.abs(lat),
  GPSLatitudeRef: lat >= 0 ? "N" : "S",
  GPSLongitude: Math.abs(lon),
  GPSLongitudeRef: lon >= 0 ? "E" : "W",
});

export async function applyMoves(
  destination: string,
  moves: readonly PlannedMove[],
  { exiftool, onProgress, now = () => new Date() }: ApplyDeps,
): Promise<ApplyResult> {
  const journalDir = join(destination, ".shooty");
  await mkdir(journalDir, { recursive: true });
  const stamp = now().toISOString().replace(/[:.]/g, "-");
  const journalPath = join(journalDir, `journal-${stamp}.jsonl`);
  const log = (entry: JournalEntry) => appendFile(journalPath, `${JSON.stringify(entry)}\n`, "utf8");
  await log({ type: "header", version: 1, createdAt: now().toISOString(), destination });

  const result: ApplyResult = { journalPath, destination, moved: 0, gpsWritten: 0, failed: [] };
  let done = 0;
  onProgress?.({ phase: "moving", done, total: moves.length });

  for (const move of moves) {
    const fileName = basename(move.source);
    try {
      const dir = safeTargetDir(destination, move.segments);
      await ensureDir(dir, log);

      const wanted = move.rename ? `${sanitizeSegment(move.rename) || stemOf(fileName)}${extname(fileName)}` : fileName;
      let target = join(dir, wanted);
      if (resolve(target) !== resolve(move.source)) {
        target = uniquePath(dir, wanted);
        await moveFile(move.source, target);
        await log({ type: "move", from: move.source, to: target });
        result.moved++;
      }

      const movedSidecars: string[] = [];
      for (const sidecar of move.sidecars) {
        let to = sidecarTarget(sidecar, fileName, basename(target), dir);
        if (resolve(to) === resolve(sidecar)) {
          movedSidecars.push(to);
          continue;
        }
        to = uniquePath(dirname(to), basename(to));
        await moveFile(sidecar, to);
        await log({ type: "move", from: sidecar, to });
        movedSidecars.push(to);
      }

      const marks = move.marks ? markTags(move.marks) : {};
      if (Object.keys(marks).length) {
        // Photos that hold XMP take it inside; RAW files and clips get a sidecar (rewriting a
        // multi-gigabyte clip, maybe over a network share, just for stars isn't worth it).
        const inside = EMBED_GPS_EXTENSIONS.has(extensionOf(target));
        const sidecar = join(dir, `${stemOf(target)}.xmp`);
        const existing = movedSidecars.find((s) => s.toLowerCase() === sidecar.toLowerCase());
        const file = inside ? target : (existing ?? sidecar);
        if (inside || existing) {
          const before = (await exiftool.readRaw(file, ["-n", ...Object.keys(marks).map((k) => `-${k}`)])) as Record<string, unknown>;
          const previous: Record<string, string | number | null> = {};
          for (const key of Object.keys(marks)) {
            const value = before[key.split(":")[1]!];
            previous[key] = typeof value === "string" || typeof value === "number" ? value : null;
          }
          await exiftool.write(file, marks as never, { writeArgs: ["-overwrite_original"] });
          await log({ type: "tags-written", path: file, previous });
        } else {
          await exiftool.write(file, marks as never, { writeArgs: [] });
          await log({ type: "sidecar-created", path: file });
          movedSidecars.push(file);
        }
        result.marked = (result.marked ?? 0) + 1;
      }

      if (move.gps) {
        if (EMBED_GPS_EXTENSIONS.has(extensionOf(target))) {
          await exiftool.write(target, gpsTags(move.gps), { writeArgs: ["-overwrite_original"] });
          await log({ type: "gps-written", path: target });
        } else {
          const sidecar = join(dir, `${stemOf(target)}.xmp`);
          const existing = movedSidecars.find((s) => s.toLowerCase() === sidecar.toLowerCase());
          if (existing) {
            await exiftool.write(existing, gpsTags(move.gps), { writeArgs: ["-overwrite_original"] });
            await log({ type: "gps-written", path: existing });
          } else {
            await exiftool.write(sidecar, gpsTags(move.gps), { writeArgs: [] });
            await log({ type: "sidecar-created", path: sidecar });
          }
        }
        result.gpsWritten++;
      }
    } catch (error) {
      result.failed.push({ fileName, message: errorMessage(error) });
    }
    onProgress?.({ phase: "moving", done: ++done, total: moves.length });
  }
  return result;
}

export async function readJournal(journalPath: string): Promise<JournalEntry[]> {
  const text = await readFile(journalPath, "utf8");
  return text
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as JournalEntry);
}

export async function undoJournal(
  journalPath: string,
  { exiftool, onProgress, now = () => new Date() }: ApplyDeps,
): Promise<UndoResult> {
  const entries = await readJournal(journalPath);
  if (entries[0]?.type !== "header") throw new Error("Not a Shooty journal");
  if (entries.some((e) => e.type === "undone")) throw new Error("This session was already undone");

  const result: UndoResult = { restored: 0, failed: [] };
  const steps = entries.slice(1).reverse();
  let done = 0;
  for (const entry of steps) {
    try {
      switch (entry.type) {
        case "move":
          await mkdir(dirname(entry.from), { recursive: true });
          await moveFile(entry.to, entry.from);
          result.restored++;
          break;
        case "sidecar-created":
          if (existsSync(entry.path)) await unlink(entry.path);
          break;
        case "tags-written":
          await exiftool.write(entry.path, entry.previous as never, { writeArgs: ["-overwrite_original"] });
          break;
        case "gps-written":
          await exiftool.write(
            entry.path,
            { GPSLatitude: null, GPSLatitudeRef: null, GPSLongitude: null, GPSLongitudeRef: null },
            { writeArgs: ["-overwrite_original"] },
          );
          break;
        case "mkdir":
          await rmdir(entry.path).catch(() => undefined); // only removes it if empty
          break;
      }
    } catch (error) {
      const path = entry.type === "move" ? entry.to : "path" in entry ? entry.path : "";
      result.failed.push({ fileName: basename(path), message: errorMessage(error) });
    }
    onProgress?.({ phase: "undoing", done: ++done, total: steps.length });
  }
  await appendFile(journalPath, `${JSON.stringify({ type: "undone", at: now().toISOString() })}\n`, "utf8");
  return result;
}
