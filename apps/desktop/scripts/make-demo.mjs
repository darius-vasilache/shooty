#!/usr/bin/env node
/**
 * Generates a demo wedding shoot to try Shooty Desktop without real photos:
 * two shooters, colourful placeholder photos, a QR sync photo, phone reports
 * and (if ffmpeg is installed) a few clips.
 *
 *   node scripts/make-demo.mjs ./demo-shoot
 *
 * Requires ImageMagick (`magick` or `convert`). Everything is local.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ExifTool } from "exiftool-vendored";
import QRCode from "qrcode";

const out = resolve(process.argv[2] ?? "demo-shoot");
const has = (cmd) => {
  try {
    execFileSync(cmd, ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
const magick = has("magick") ? ["magick"] : has("convert") ? ["convert"] : null;
if (!magick) throw new Error("ImageMagick is required");
const ffmpeg = has("ffmpeg");

const MIN = 60_000;
const OFFSET = 180; // Romania in summer, UTC+3
const at = (h, m = 0) => Date.UTC(2026, 5, 14, h - 3, m);
const exifDate = (t) => new Date(t + OFFSET * MIN).toISOString().slice(0, 19).replace("T", " ").replace(/-/g, ":");

const HOME = { lat: 44.4268, lon: 26.1025 };
const CHURCH = { lat: 44.4396, lon: 26.0963 };
const FOREST = { lat: 44.4932, lon: 26.1342 };
const VENUE = { lat: 44.4615, lon: 26.0697 };
const PALETTE = {
  home: ["#f6d365", "#fda085"],
  church: ["#a1c4fd", "#c2a36b"],
  forest: ["#5a8f3c", "#1f3b2c"],
  venue: ["#8e5bd6", "#f472b6"],
};

function track(stops) {
  const points = [];
  const jitter = (p, i) => ({ lat: p.lat + Math.sin(i * 1.7) * 0.00003, lon: p.lon + Math.cos(i * 2.3) * 0.00003 });
  stops.forEach(([place, from, to], s) => {
    for (let t = from, i = 0; t <= to; t += MIN, i++) points.push({ t, ...jitter(place, i), accuracyMeters: 8 });
    const next = stops[s + 1];
    if (next) {
      for (let t = to + MIN; t < next[1]; t += MIN) {
        const f = (t - to) / (next[1] - to);
        points.push({ t, lat: place.lat + (next[0].lat - place.lat) * f, lon: place.lon + (next[0].lon - place.lon) * f });
      }
    }
  });
  return points;
}

function report(sessionId, operator, stops, extra = {}) {
  return {
    format: "shooty-report",
    version: 1,
    sessionId,
    createdAt: stops[0][1],
    utcOffsetMinutes: OFFSET,
    app: { name: "shooty", version: "0.1.0", platform: "ios" },
    operator: { name: operator },
    event: { presetId: "wedding", name: "Nunta Ioana & Andrei", icon: "rings", color: "#F472B6", output: { template: "{seq} - {place}", mode: "both", writeGps: true } },
    places: [
      { id: "church", name: "Biserica Sf. Nicolae", origin: "predefined", ...CHURCH, radiusMeters: 150 },
      { id: "venue", name: "Restaurant", origin: "predefined", ...VENUE, radiusMeters: 200 },
    ],
    track: track(stops),
    ...extra,
  };
}

const exiftool = new ExifTool({ maxProcs: 4 });
rmSync(out, { recursive: true, force: true });
let seed = 1;

async function photo(dir, name, phoneTime, palette, camera, clockSkewMs = 0) {
  const path = join(dir, name);
  const [a, b] = palette;
  const angle = (seed * 47) % 360;
  execFileSync(magick[0], [
    "-size", "900x600", "-seed", String(seed++), `plasma:${a}-${b}`,
    "-blur", "0x6", "(", "-size", "900x600", `gradient:${a}-${b}`, "-distort", "SRT", String(angle), ")",
    "-compose", "soft-light", "-composite", "-modulate", "100,120", "-quality", "82", path,
  ]);
  await exiftool.write(path, { ...camera, DateTimeOriginal: exifDate(phoneTime + clockSkewMs) }, { writeArgs: ["-overwrite_original"] });
}

async function qrPhoto(dir, name, sessionId, phoneTime, camera, clockSkewMs) {
  const qr = join(out, "qr.png");
  await QRCode.toFile(qr, `shooty:v1:${sessionId}:${phoneTime}`, { width: 360, margin: 2 });
  const path = join(dir, name);
  execFileSync(magick[0], [
    "-size", "900x600", "gradient:#2a2a30-#101014",
    "(", "-size", "420x600", "xc:#0b0b0d", "-fill", "#1c1c22", "-draw", "roundrectangle 0,0 419,599 40,40", ")",
    "-geometry", "+240+0", "-composite", qr, "-geometry", "+270+120", "-composite", "-quality", "90", path,
  ]);
  rmSync(qr);
  await exiftool.write(path, { ...camera, DateTimeOriginal: exifDate(phoneTime + clockSkewMs) }, { writeArgs: ["-overwrite_original"] });
}

function clip(dir, name, phoneTime, palette) {
  if (!ffmpeg) return;
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-f", "lavfi", "-i", `color=c=${palette[0]}:s=320x180:d=1`, "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-metadata", `creation_time=${new Date(phoneTime).toISOString()}`, "-y", join(dir, name),
  ]);
}

// Ana: Sony A7 IV, clock 2 min 40 s fast, synced with the QR code.
const ana = join(out, "Ana", "DCIM", "100MSDCF");
mkdirSync(ana, { recursive: true });
const sony = { Make: "SONY", Model: "ILCE-7M4", SerialNumber: "4012345" };
const anaSkew = 160_000;
await qrPhoto(ana, "DSC00001.JPG", "nunta-ana", at(10, 1), sony, anaSkew);
let n = 2;
const shots = [
  ["home", at(10, 5), at(10, 55), 8],
  ["church", at(11, 25), at(12, 55), 10],
  ["forest", at(13, 35), at(14, 25), 9],
  ["venue", at(15, 5), at(16, 50), 9],
];
for (const [place, from, to, count] of shots) {
  for (let i = 0; i < count; i++) {
    const t = from + Math.round(((to - from) * i) / (count - 1));
    await photo(ana, `DSC${String(n++).padStart(5, "0")}.JPG`, t, PALETTE[place], sony, anaSkew);
  }
}
// A shot taken from the car between the church and the forest.
await photo(ana, `DSC${String(n++).padStart(5, "0")}.JPG`, at(13, 10), ["#7a7f87", "#c9b38a"], sony, anaSkew);
writeFileSync(
  join(out, "Ana.shooty"),
  JSON.stringify(
    report("nunta-ana", "Ana", [[HOME, at(10), at(11)], [CHURCH, at(11, 20), at(13)], [FOREST, at(13, 30), at(14, 30)], [VENUE, at(15), at(17)]], {
      syncs: [{ method: "qr", id: "s1", t: at(10, 1), cameraLabel: "A7 IV" }],
    }),
  ),
);

// Mihai: Canon EOS R6 shooting video and stills, never synced, clock correct.
const mihai = join(out, "Mihai", "DCIM", "100CANON");
mkdirSync(mihai, { recursive: true });
const canon = { Make: "Canon", Model: "Canon EOS R6", SerialNumber: "083021001234" };
n = 1;
for (const [place, from, to, count] of [["home", at(10, 10), at(10, 50), 5], ["church", at(11, 30), at(12, 45), 6], ["venue", at(15, 10), at(16, 40), 6]]) {
  for (let i = 0; i < count; i++) {
    const t = from + Math.round(((to - from) * i) / (count - 1));
    await photo(mihai, `IMG_${String(n++).padStart(4, "0")}.JPG`, t, PALETTE[place], canon);
  }
}
clip(mihai, "MVI_0101.MP4", at(11, 40), PALETTE.church);
clip(mihai, "MVI_0102.MP4", at(15, 30), PALETTE.venue);
writeFileSync(
  join(out, "Mihai.shooty"),
  JSON.stringify(report("nunta-mihai", "Mihai", [[HOME, at(10), at(11)], [CHURCH, at(11, 20), at(13)], [VENUE, at(13, 40), at(17)]])),
);

await exiftool.end();
console.log(`Demo shoot written to ${out}`);
