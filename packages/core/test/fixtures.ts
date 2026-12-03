import { distanceMeters, interpolate, type LatLon } from "../src/geo.js";
import type { MediaItem } from "../src/organize.js";
import { parseReport, type Report, type ReportInput } from "../src/report.js";
import type { TrackPoint } from "../src/track.js";

export const MIN = 60_000;
export const HOUR = 60 * MIN;
/** 2026-06-14 10:00 local time in Romania (UTC+3 in summer). */
export const UTC_OFFSET = 180;
export const T0 = Date.UTC(2026, 5, 14, 7, 0);
export const at = (h: number, m = 0): number => T0 + (h - 10) * HOUR + m * MIN;

// Real places around Bucharest, several km apart.
export const HOME: LatLon = { lat: 44.4268, lon: 26.1025 };
export const CHURCH: LatLon = { lat: 44.4396, lon: 26.0963 };
export const FOREST: LatLon = { lat: 44.4932, lon: 26.1342 };
export const VENUE: LatLon = { lat: 44.4615, lon: 26.0697 };

/** Deterministic jitter of a few meters, like a real GPS fix. */
function jitter(p: LatLon, i: number): LatLon {
  return { lat: p.lat + Math.sin(i * 1.7) * 0.00003, lon: p.lon + Math.cos(i * 2.3) * 0.00003 };
}

export function stay(p: LatLon, from: number, to: number, every = MIN): TrackPoint[] {
  const out: TrackPoint[] = [];
  for (let t = from, i = 0; t <= to; t += every, i++) out.push({ t, ...jitter(p, i), accuracyMeters: 10 });
  return out;
}

export function drive(a: LatLon, b: LatLon, from: number, to: number, every = MIN): TrackPoint[] {
  const out: TrackPoint[] = [];
  for (let t = from + every; t < to; t += every) out.push({ t, ...interpolate(a, b, (t - from) / (to - from)) });
  return out;
}

/** Home 10–11, church 11:20–13, forest 13:30–14:30, venue 15–16, home again 16:30–17. */
export const WEDDING_TRACK: TrackPoint[] = [
  ...stay(HOME, at(10), at(11)),
  ...drive(HOME, CHURCH, at(11), at(11, 20)),
  ...stay(CHURCH, at(11, 20), at(13)),
  ...drive(CHURCH, FOREST, at(13), at(13, 30)),
  ...stay(FOREST, at(13, 30), at(14, 30)),
  ...drive(FOREST, VENUE, at(14, 30), at(15)),
  ...stay(VENUE, at(15), at(16)),
  ...drive(VENUE, HOME, at(16), at(16, 30)),
  ...stay(HOME, at(16, 30), at(17)),
];

export function report(overrides: Partial<ReportInput> = {}): Report {
  return parseReport({
    format: "shooty-report",
    version: 1,
    sessionId: "wedding-0614",
    createdAt: at(10),
    utcOffsetMinutes: UTC_OFFSET,
    app: { name: "shooty", version: "0.1.0", platform: "ios" },
    track: WEDDING_TRACK,
    ...overrides,
  });
}

export const CAMERA = "Sony ILCE-7M4#4012345:exif";
/** The camera's clock is set to local time and runs 3 minutes fast. */
export const CAMERA_FAST_MS = 3 * MIN;
export const toCameraTime = (phoneTime: number): number => phoneTime + UTC_OFFSET * MIN + CAMERA_FAST_MS;

export function photo(id: string, phoneTime: number, operatorId = "op1", clock = CAMERA): MediaItem {
  return { id, operatorId, kind: "photo", clock, captureTime: toCameraTime(phoneTime), timeBasis: "naive-local" };
}

export const syncAt = (phoneTime: number, clock = CAMERA) => ({ clock, phoneTime, cameraTime: toCameraTime(phoneTime) });

export { distanceMeters };
