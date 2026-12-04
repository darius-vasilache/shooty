import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { ExifTool } from "exiftool-vendored";
import QRCode from "qrcode";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { encodeSyncPayload, organize, parseReport, renderPathTemplate, type Report } from "@shooty/core";
import { applyMoves, readJournal, undoJournal } from "../src/main/apply.js";
import { createQrDecoder } from "../src/main/qr.js";
import { openScanCache } from "../src/main/scan-cache.js";
import { scan, type FileFacts, type MediaRecord } from "../src/main/scan.js";

/**
 * ImageMagick 7 is `magick`; version 6 is `convert`. On Windows, `convert` is also a
 * system disk tool, so only trust it when it answers like ImageMagick.
 */
const imageMagick = (() => {
  for (const cmd of ["magick", "convert"]) {
    try {
      if (execFileSync(cmd, ["-version"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).includes("ImageMagick")) return cmd;
    } catch {
      // not this one
    }
  }
  return null;
})();
const hasImageMagick = imageMagick !== null;
const convert = (args: string[]) => execFileSync(imageMagick!, args);

const MIN = 60_000;
// 2026-06-14, Romania (UTC+3). Phone times are real instants.
const at = (h: number, m = 0) => Date.UTC(2026, 5, 14, h - 3, m);
const HOME = { lat: 44.4268, lon: 26.1025 };
const CHURCH = { lat: 44.4396, lon: 26.0963 };
const OWN_GPS = { lat: 44.4401, lon: 26.0963 };
/** The camera's clock: local time, 2 minutes 30 seconds fast. */
const cameraClock = (phoneTime: number) => phoneTime + 180 * MIN + 150_000;
const exifDate = (t: number) => new Date(t).toISOString().slice(0, 19).replace("T", " ").replace(/-/g, ":");

function track(): Report["track"] {
  const points: Report["track"] = [];
  for (let t = at(10); t <= at(11); t += MIN) points.push({ t, ...HOME });
  for (let t = at(11, 20); t <= at(12, 30); t += MIN) points.push({ t, ...CHURCH });
  return points;
}

describe.skipIf(!hasImageMagick)("desktop workflow: scan → sync → organize → apply → undo", () => {
  const exiftool = new ExifTool({ maxProcs: 2 });
  let root: string;
  let card: string;
  let records: MediaRecord[];
  let report: Report;

  const photo = async (name: string, phoneTime: number, extra: Record<string, unknown> = {}, image?: string) => {
    const path = join(card, name);
    const isTiffRaw = name.endsWith(".ARW");
    const tmp = join(root, `src-${name}${isTiffRaw ? ".tif" : ".jpg"}`);
    if (image) execFileSync("cp", [image, tmp]);
    else convert(["-size", "96x64", "xc:#556677", tmp]);
    await exiftool.write(
      tmp,
      { Make: "SONY", Model: "ILCE-7M4", SerialNumber: "4012345", DateTimeOriginal: exifDate(cameraClock(phoneTime)), ...extra },
      { writeArgs: ["-overwrite_original"] },
    );
    execFileSync("mv", [tmp, path]);
  };

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), "shooty-desktop-"));
    card = join(root, "card", "DCIM", "100MSDCF");
    mkdirSync(card, { recursive: true });

    report = parseReport({
      format: "shooty-report",
      version: 1,
      sessionId: "wedding-0614",
      createdAt: at(10),
      utcOffsetMinutes: 180,
      app: { name: "shooty", version: "0.1.0", platform: "ios" },
      track: track(),
      syncs: [{ method: "qr", id: "s1", t: at(10, 2) }],
    });

    // The sync photo: a phone showing the live QR code, photographed by the camera.
    const qrPng = join(root, "qr.png");
    await QRCode.toFile(qrPng, encodeSyncPayload({ sessionId: "wedding-0614", phoneTime: at(10, 2) }), { width: 500 });
    const syncJpg = join(root, "sync.jpg");
    convert(["-size", "1200x800", "xc:#333", qrPng, "-geometry", "+350+150", "-composite", syncJpg]);

    await photo("DSC00001.JPG", at(10, 2), {}, syncJpg);
    await photo("DSC00002.JPG", at(10, 30), { LensModel: "50 mm f/1.8", FNumber: 1.8, ExposureTime: 0.008, ISO: 800 });
    await photo("DSC00003.ARW", at(12));
    writeFileSync(join(card, "DSC00003.xmp"), '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>');
    await photo("DSC00004.ARW", at(12, 10));
    // This camera had GPS of its own, ~55 m from the church: it's used for placing, and never overwritten.
    await photo("DSC00005.JPG", at(12, 15), { GPSLatitude: OWN_GPS.lat, GPSLatitudeRef: "N", GPSLongitude: OWN_GPS.lon, GPSLongitudeRef: "E" });
    writeFileSync(join(card, "notes.txt"), "not media");
  });

  afterAll(async () => {
    await exiftool.end();
    rmSync(root, { recursive: true, force: true });
  });

  it("cancels a scan during metadata reads before QR matching", async () => {
    const controller = new AbortController();
    const phases: string[] = [];
    await expect(scan([{ id: "op1", name: "Ana", folders: [card] }], { op1: [report] }, {
      exiftool,
      decodeQr: async () => [],
      signal: controller.signal,
      onProgress: ({ phase, done }) => {
        phases.push(phase);
        if (phase === "metadata" && done === 1) controller.abort();
      },
    })).rejects.toMatchObject({ name: "AbortError" });
    expect(phases).not.toContain("sync");
  });

  it("scans media and finds the QR sync", async () => {
    const out = await scan([{ id: "op1", name: "Ana", folders: [join(root, "card")] }], { op1: [report] }, {
      exiftool,
      decodeQr: createQrDecoder(),
    });
    records = out.records;
    expect(out.errors).toEqual([]);
    expect(records.map((r) => r.fileName)).toEqual([
      "DSC00001.JPG",
      "DSC00002.JPG",
      "DSC00003.ARW",
      "DSC00004.ARW",
      "DSC00005.JPG",
    ]);
    expect(records[2]!.sidecars.map((s) => relative(card, s))).toEqual(["DSC00003.xmp"]);
    expect(records[4]!.hasGps).toBe(true);
    expect(records[0]).toMatchObject({ cameraLabel: "SONY ILCE-7M4 ·2345", timeBasis: "naive-local" });
    expect(records[1]!.photo).toEqual({ lens: "50 mm f/1.8", aperture: 1.8, exposureTime: 0.008, iso: 800 });

    expect(out.syncs).toHaveLength(1);
    expect(out.syncs[0]).toMatchObject({ mediaId: records[0]!.id, phoneTime: at(10, 2) });
  });

  it("reads each file once: a second scan only checks them, and reads again what changed", async () => {
    const cache = openScanCache<FileFacts>(join(root, "scan-cache"));
    let reads = 0;
    const counting = new Proxy(exiftool, {
      get(target, key, receiver) {
        if (key === "readRaw") return (...args: Parameters<ExifTool["readRaw"]>) => (reads++, target.readRaw(...args));
        return Reflect.get(target, key, receiver);
      },
    });
    const operators = [{ id: "op1", name: "Ana", folders: [join(root, "card")] }];
    const first = await scan(operators, { op1: [report] }, { exiftool: counting, decodeQr: createQrDecoder(), cache });
    const firstReads = reads;
    expect(firstReads).toBeGreaterThanOrEqual(5);

    reads = 0;
    // A new run of the app: the cache comes from disk.
    const again = await scan(operators, { op1: [report] }, { exiftool: counting, decodeQr: createQrDecoder(), cache: openScanCache<FileFacts>(join(root, "scan-cache")) });
    expect(reads).toBe(0);
    expect(again.records).toEqual(first.records);
    expect(again.syncs).toEqual(first.syncs);

    // One file changes: only it is read again.
    await exiftool.write(join(card, "DSC00002.JPG"), { Artist: "Ana" }, { writeArgs: ["-overwrite_original"] });
    reads = 0;
    await scan(operators, { op1: [report] }, { exiftool: counting, decodeQr: createQrDecoder(), cache: openScanCache<FileFacts>(join(root, "scan-cache")) });
    expect(reads).toBe(1);
  });

  it("moves files into place folders, writes GPS, and can undo everything", async () => {
    const decoderFree = await scan([{ id: "op1", name: "Ana", folders: [join(root, "card")] }], { op1: [report] }, {
      exiftool,
      decodeQr: createQrDecoder(),
    });
    const plan = organize({
      operators: [{ id: "op1", reports: [report] }],
      media: decoderFree.records,
      syncPoints: decoderFree.syncs,
      options: { minDwellMs: 5 * MIN },
    });
    // The camera is 2:30 fast; with the sync applied, times are exact.
    expect(plan.assignments[1]!.phoneTime).toBe(at(10, 30));
    expect(plan.groups.map((g) => g.mediaIds.length)).toEqual([2, 3]);

    const byId = new Map(decoderFree.records.map((r) => [r.id, r]));
    const assignment = new Map(plan.assignments.map((a) => [a.mediaId, a]));
    const destination = join(root, "card");
    const moves = plan.groups.flatMap((g) =>
      g.mediaIds.map((id) => {
        const record = byId.get(id)!;
        return {
          source: record.path,
          sidecars: record.sidecars,
          segments: renderPathTemplate("{seq} - {place}", { seq: g.seq, place: g.name }),
          gps: record.hasGps ? undefined : assignment.get(id)!.position,
          // Marks from the review: stars and a colour on a JPEG, a reject on a RAW that has a sidecar.
          ...(record.fileName === "DSC00002.JPG" ? { marks: { rating: 4, label: "Red" as const, pick: true } } : {}),
          ...(record.fileName === "DSC00003.ARW" ? { marks: { reject: true }, rename: "2026-06-14_Place 2_0001" } : {}),
        };
      }),
    );

    const result = await applyMoves(destination, moves, { exiftool });
    expect(result.failed).toEqual([]);
    expect(result.moved).toBe(5);
    expect(result.gpsWritten).toBe(4);

    const tree = (dir: string): string[] =>
      readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && !e.parentPath.includes(".shooty"))
        .map((e) => relative(destination, join(e.parentPath, e.name)))
        .sort();
    expect(tree(destination)).toEqual([
      "01 - Place 1/DSC00001.JPG",
      "01 - Place 1/DSC00002.JPG",
      "02 - Place 2/2026-06-14_Place 2_0001.ARW",
      "02 - Place 2/2026-06-14_Place 2_0001.xmp",
      "02 - Place 2/DSC00004.ARW",
      "02 - Place 2/DSC00004.xmp",
      "02 - Place 2/DSC00005.JPG",
      "DCIM/100MSDCF/notes.txt",
    ]);

    const jpegGps = await exiftool.readRaw(join(destination, "01 - Place 1", "DSC00002.JPG"), ["-n", "-GPSLatitude", "-GPSLongitude"]);
    expect(jpegGps.GPSLatitude).toBeCloseTo(HOME.lat, 4);
    const sidecarGps = await exiftool.readRaw(join(destination, "02 - Place 2", "DSC00004.xmp"), ["-n", "-GPSLatitude", "-GPSLongitude"]);
    expect(sidecarGps.GPSLongitude).toBeCloseTo(CHURCH.lon, 4);
    expect(result.marked).toBe(2);
    const xmpArgs = ["-n", "-XMP-xmp:Rating", "-XMP-xmp:Label", "-XMP-xmpDM:Good"];
    expect(await exiftool.readRaw(join(destination, "01 - Place 1", "DSC00002.JPG"), xmpArgs)).toMatchObject({ Rating: 4, Label: "Red", Good: true });
    // Renamed with its sidecar, which carries the marks.
    expect(await exiftool.readRaw(join(destination, "02 - Place 2", "2026-06-14_Place 2_0001.xmp"), xmpArgs)).toMatchObject({ Rating: -1, Good: false });
    // Existing GPS is never replaced.
    const kept = await exiftool.readRaw(join(destination, "02 - Place 2", "DSC00005.JPG"), ["-n", "-GPSLatitude"]);
    expect(kept.GPSLatitude).toBeCloseTo(OWN_GPS.lat, 6);

    const undo = await undoJournal(result.journalPath, { exiftool });
    expect(undo.failed).toEqual([]);
    expect(undo.restored).toBe(6);
    expect(tree(destination)).toEqual([
      "DCIM/100MSDCF/DSC00001.JPG",
      "DCIM/100MSDCF/DSC00002.JPG",
      "DCIM/100MSDCF/DSC00003.ARW",
      "DCIM/100MSDCF/DSC00003.xmp",
      "DCIM/100MSDCF/DSC00004.ARW",
      "DCIM/100MSDCF/DSC00005.JPG",
      "DCIM/100MSDCF/notes.txt",
    ]);
    expect(existsSync(join(destination, "01 - Place 1"))).toBe(false);
    const restoredGps = await exiftool.readRaw(join(card, "DSC00002.JPG"), ["-n", "-GPSLatitude"]);
    expect(restoredGps.GPSLatitude).toBeUndefined();
    // Undo takes the marks back off too.
    const restoredMarks = await exiftool.readRaw(join(card, "DSC00002.JPG"), xmpArgs);
    expect(restoredMarks.Rating).toBeUndefined();
    expect(restoredMarks.Label).toBeUndefined();
    expect((await exiftool.readRaw(join(card, "DSC00003.xmp"), xmpArgs)).Rating).toBeUndefined();

    const journal = await readJournal(result.journalPath);
    expect(journal.at(-1)!.type).toBe("undone");
    await expect(undoJournal(result.journalPath, { exiftool })).rejects.toThrow(/already undone/);
  });
});
