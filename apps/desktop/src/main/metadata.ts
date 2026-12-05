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
  // "Owner name" / "Copyright" set in the camera's menu: tells two identical bodies apart when files carry no serial.
  "-OwnerName",
  "-Artist",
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

const ROMAN = ["", "", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/** The brand as people write it: "NIKON CORPORATION" → "Nikon", "SONY" → "Sony". */
export function friendlyMake(make: string): string {
  const m = make.trim().toLowerCase();
  const known: Array<[RegExp, string]> = [
    [/^sony/, "Sony"],
    [/^nikon/, "Nikon"],
    [/^canon/, "Canon"],
    [/^fujifilm|^fuji/, "Fujifilm"],
    [/^olympus|^om digital/, "OM System"],
    [/^panasonic/, "Panasonic"],
    [/^leica/, "Leica"],
    [/^ricoh|^pentax/, "Ricoh"],
    [/^samsung/, "Samsung"],
    [/^google/, "Google"],
    [/^apple/, "Apple"],
    [/^gopro/, "GoPro"],
    [/^dji/, "DJI"],
    [/^blackmagic/, "Blackmagic"],
    [/^insta360|^arashi/, "Insta360"],
  ];
  return known.find(([re]) => re.test(m))?.[1] ?? make.trim();
}

/**
 * The model as it's sold, where the file says a code: Sony "ILCE-7M4" → "α7 IV",
 * "ILME-FX3" → "FX3", "DSC-RX100M7" → "RX100 VII"; Nikon "Z 6_2" → "Z6 II". Others as written.
 */
export function friendlyModel(make: string, model: string): string {
  const brand = friendlyMake(make);
  let m = model.trim();
  // Drop the brand when the model repeats it ("NIKON Z 6_2", "Canon EOS R7" keeps "Canon" below).
  if (brand !== "Canon") m = m.replace(new RegExp(`^${make.trim().split(" ")[0]}\\s+`, "i"), "");
  if (brand === "Sony") {
    const alpha = /^ILCE-(\d+)([A-Z]*?)(?:M(\d))?(A)?$/i.exec(m);
    if (alpha) return `α${alpha[1]}${alpha[2] ?? ""}${alpha[3] ? ` ${ROMAN[Number(alpha[3])] ?? alpha[3]}` : ""}`;
    const cinema = /^ILME-(FX\d+)$/i.exec(m);
    if (cinema) return cinema[1]!.toUpperCase();
    const rx = /^DSC-(RX\d+)(?:M(\d))?$/i.exec(m);
    if (rx) return `${rx[1]}${rx[2] ? ` ${ROMAN[Number(rx[2])] ?? rx[2]}` : ""}`;
  }
  if (brand === "Nikon") {
    const z = /^Z\s*(\d+|f|fc|50|30)(?:_(\d))?$/i.exec(m);
    if (z) return `Z${z[1]}${z[2] ? ` ${ROMAN[Number(z[2])] ?? z[2]}` : ""}`;
  }
  return m;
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
  const owner = serial ? undefined : (str(tags.OwnerName) ?? str(tags.Artist))?.replace(/[:#]/g, " ").trim() || undefined;
  // Empty when the file says nothing about the camera; the UI shows a translated "Unknown camera".
  // Shown as people say it ("Sony α7 IV"); the key keeps the codes, so nothing else changes.
  const shown = model && make ? friendlyModel(make, model) : model;
  const brand = make ? friendlyMake(make) : undefined;
  const name = shown ? (brand && !shown.toLowerCase().startsWith(brand.toLowerCase()) ? `${brand} ${shown}` : shown) : (brand ?? "");
  return {
    key: `${make ?? ""} ${model ?? ""}#${serial ?? (owner ? `owner ${owner}` : "?")}`.trim(),
    label: serial && name ? `${name} ·${serial.slice(-4)}` : owner && name ? `${name} · ${owner}` : name,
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
