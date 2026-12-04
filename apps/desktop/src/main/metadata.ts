import type { TimeBasis } from "@shooty/core";
import type { PhotoMetadata } from "../shared/types.js";

/** Raw exiftool tags (read with `-n`, no group prefixes). */
export type RawTags = Record<string, unknown>;

export const METADATA_ARGS = [
  "-n",
  // Don't scan to the end of JPEGs for trailers: on a network share that means reading the whole file.
  "-fast",
  "-FileSize",
  "-Make",
  "-Model",
  "-DeviceModelName",
  "-SerialNumber",
  "-InternalSerialNumber",
  "-BodySerialNumber",
  "-CameraSerialNumber",
  "-DeviceSerialNo",
  "-SubSecDateTimeOriginal",
  "-DateTimeOriginal",
  "-OffsetTimeOriginal",
  "-CreationDateValue",
  "-CreationDate",
  "-CreateDate",
  "-FileModifyDate",
  "-GPSLatitude",
  "-GPSLongitude",
  "-LensModel",
  "-Lens",
  "-FNumber",
  "-ExposureTime",
  "-ISO",
  // Clips: length and HDR curve (1 = Rec.709, 16 = PQ, 18 = HLG), read from the header.
  "-Duration",
  "-TransferCharacteristics",
];

export interface ParsedTime {
  time: number;
  basis: TimeBasis;
  source: "metadata" | "file";
}

const DATE = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?\s*(Z|[+-]\d{2}:?\d{2})?$/;

/**
 * Parses an exiftool date. With a zone it is a real instant (`utc` basis);
 * without, the wall-clock fields are kept as if UTC (`naive-local`).
 */
export function parseExifDate(value: unknown, offsetTag?: unknown): { time: number; basis: TimeBasis } | null {
  if (typeof value !== "string") return null;
  const m = DATE.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s, frac, zone] = m;
  if (Number(y) < 1971 || Number(mo) === 0 || Number(d) === 0) return null;
  const ms = frac ? Math.round(Number(`0.${frac}`) * 1000) : 0;
  const wall = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s), ms);
  const tz = zone ?? (typeof offsetTag === "string" && /^[+-]\d{2}:?\d{2}$/.test(offsetTag) ? offsetTag : undefined);
  if (!tz) return { time: wall, basis: "naive-local" };
  if (tz === "Z") return { time: wall, basis: "utc" };
  const sign = tz.startsWith("-") ? -1 : 1;
  const digits = tz.slice(1).replace(":", "");
  const minutes = Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2));
  return { time: wall - sign * minutes * 60_000, basis: "utc" };
}

export function captureTime(tags: RawTags, kind: "photo" | "video"): ParsedTime | null {
  const fromMeta = (value: unknown, offset?: unknown) => {
    const parsed = parseExifDate(value, offset);
    return parsed ? { ...parsed, source: "metadata" as const } : null;
  };
  const offset = tags.OffsetTimeOriginal;
  const candidates =
    kind === "photo"
      ? [
          () => fromMeta(tags.SubSecDateTimeOriginal, offset),
          () => fromMeta(tags.DateTimeOriginal, offset),
          () => fromMeta(tags.CreateDate),
        ]
      : [
          () => fromMeta(tags.CreationDateValue),
          () => fromMeta(tags.CreationDate),
          () => fromMeta(tags.SubSecDateTimeOriginal, offset),
          // QuickTime CreateDate is UTC by specification.
          () => {
            const parsed = fromMeta(tags.CreateDate);
            return parsed && parsed.basis === "naive-local" ? { ...parsed, basis: "utc" as const } : parsed;
          },
          () => fromMeta(tags.DateTimeOriginal, offset),
        ];
  for (const candidate of candidates) {
    const result = candidate();
    if (result) return result;
  }
  const file = parseExifDate(tags.FileModifyDate);
  return file ? { ...file, source: "file" } : null;
}

const str = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  return s.length > 0 && s !== "0" ? s : undefined;
};

const positiveNumber = (value: unknown): number | undefined => {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) && number > 0 ? number : undefined;
};

/** The capture details shown with a photo; absent or invalid tags stay omitted. */
export function photoMetadata(tags: RawTags): PhotoMetadata | undefined {
  const lens = str(tags.LensModel) ?? str(tags.Lens);
  const aperture = positiveNumber(tags.FNumber);
  const exposureTime = positiveNumber(tags.ExposureTime);
  const iso = positiveNumber(tags.ISO);
  if (!lens && !aperture && !exposureTime && !iso) return undefined;
  return {
    ...(lens ? { lens } : {}),
    ...(aperture ? { aperture } : {}),
    ...(exposureTime ? { exposureTime } : {}),
    ...(iso ? { iso } : {}),
  };
}

export interface CameraIdentity {
  /** Stable key for the camera body, e.g. "SONY ILCE-7M4#4012345". */
  key: string;
  /** Human label, e.g. "ILCE-7M4 ·2345"; empty if unknown. */
  label: string;
}

/**
 * One body, one name. Phones (and some camera apps) write the lens into the model:
 * "iPhone 15 Pro Max 120mm", "iPhone 15 Pro Max back triple camera 6.765mm f/1.78".
 * Those are the same camera and the same clock.
 */
export function normalizeModel(model: string): string {
  return model
    .replace(/\s+(back|front|rear)\b.*$/i, "")
    .replace(/\s+\d+(?:\.\d+)?\s*mm\b.*$/i, "")
    .trim();
}

export function cameraIdentity(tags: RawTags): CameraIdentity {
  const make = str(tags.Make);
  const rawModel = str(tags.Model) ?? str(tags.DeviceModelName);
  const model = rawModel ? normalizeModel(rawModel) || rawModel : undefined;
  const serial =
    str(tags.SerialNumber) ??
    str(tags.BodySerialNumber) ??
    str(tags.InternalSerialNumber) ??
    str(tags.CameraSerialNumber) ??
    str(tags.DeviceSerialNo);
  // Empty when the file says nothing about the camera; the UI shows a translated "Unknown camera".
  const name = model ? (make && !model.toLowerCase().startsWith(make.toLowerCase().split(" ")[0]!) ? `${make} ${model}` : model) : (make ?? "");
  return {
    key: `${make ?? ""} ${model ?? ""}#${serial ?? "?"}`.trim(),
    label: serial && name ? `${name} ·${serial.slice(-4)}` : name,
  };
}

export function hasGps(tags: RawTags): boolean {
  return typeof tags.GPSLatitude === "number" && typeof tags.GPSLongitude === "number";
}

/** Clip length in seconds, if the header has it. */
export function videoDuration(tags: RawTags): number | undefined {
  return typeof tags.Duration === "number" && tags.Duration > 0 ? tags.Duration : undefined;
}

/** The clip's transfer curve under ffmpeg's names, from the header's numeric code. */
export function videoTransfer(tags: RawTags): string | undefined {
  const codes: Record<number, string> = { 1: "bt709", 16: "smpte2084", 18: "arib-std-b67" };
  return typeof tags.TransferCharacteristics === "number" ? codes[tags.TransferCharacteristics] : undefined;
}

/** GPS the camera wrote into the file (signed: south and west are negative), if usable. */
export function filePosition(tags: RawTags): { lat: number; lon: number } | undefined {
  const lat = tags.GPSLatitude;
  const lon = tags.GPSLongitude;
  if (typeof lat !== "number" || typeof lon !== "number") return undefined;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return undefined;
  return { lat, lon };
}

const PHONE_MAKERS = ["apple", "google", "samsung", "xiaomi", "oneplus", "huawei", "oppo", "vivo", "motorola", "nothing", "honor", "realme"];

/** Phones set their clocks from the network and write the time zone: their times are exact. */
export function isPhoneMaker(make: unknown): boolean {
  const m = typeof make === "string" ? make.trim().toLowerCase() : "";
  return m.length > 0 && PHONE_MAKERS.some((p) => m.startsWith(p));
}
