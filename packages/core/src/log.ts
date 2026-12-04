/**
 * Log footage, turned into something a person can judge at a glance.
 *
 * Previews only: files are never changed. Transfer curves follow the makers' published
 * formulas (Canon Log 3 white paper; Apple Log profile white paper). Gamut conversion is
 * left out; a saturation lift stands in for it, which is plenty for choosing a clip.
 */

export type LogProfile = "canon-log3" | "apple-log";

export const LOG_PROFILES: readonly LogProfile[] = ["canon-log3", "apple-log"];

/** Canon Log 3 code value (0–1, legal range already expanded) → scene linear (0.18 = grey card). */
export function canonLog3ToLinear(x: number): number {
  if (x < 0.097465473) return -(10 ** ((0.12783901 - x) / 0.36726845) - 1) / 14.98325;
  if (x <= 0.15277891) return (x - 0.12512219) / 1.9754798;
  return (10 ** ((x - 0.12240537) / 0.36726845) - 1) / 14.98325;
}

const APPLE = { r0: -0.05641088, rt: 0.01, c: 47.28711236, b: 0.00964052, gamma: 0.08550479, beta: 0.69336945 };
const APPLE_PT = APPLE.c * (APPLE.rt - APPLE.r0) ** 2;

/** Apple Log code value (0–1) → scene linear. */
export function appleLogToLinear(p: number): number {
  if (p >= APPLE_PT) return 2 ** ((p - APPLE.beta) / APPLE.gamma) - APPLE.b;
  if (p >= 0) return Math.sqrt(p / APPLE.c) + APPLE.r0;
  return APPLE.r0;
}

/** The scene-linear value a profile writes as grey card (18 %). */
export const GREY = 0.18;

/**
 * Scene linear → display (Rec.709 gamma), with a soft shoulder so highlights roll off
 * instead of clipping. Mid-grey lands near 41 %, as on a normal Rec.709 picture.
 */
export function linearToDisplay(y: number): number {
  const exposed = Math.max(0, y) * 1.2;
  const white = 4;
  const toned = (exposed * (1 + exposed / (white * white))) / (1 + exposed);
  const v = Math.min(1, toned);
  return v < 0.018 ? 4.5 * v : 1.099 * v ** 0.45 - 0.099;
}

/** A 256-entry table from log code value to display value, both 0–255. */
export function logToDisplayLut(profile: LogProfile): Uint8Array {
  const toLinear = profile === "canon-log3" ? canonLog3ToLinear : appleLogToLinear;
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) lut[i] = Math.round(Math.min(1, Math.max(0, linearToDisplay(toLinear(i / 255)))) * 255);
  return lut;
}

/** What the decoder tells us about a video stream. */
export interface VideoStreamInfo {
  make?: string;
  bitDepth: number;
  /** As ffmpeg names it: "arib-std-b67" (HLG), "smpte2084" (PQ), "bt709", … */
  transfer?: string;
}

/**
 * Guesses the log profile from the stream. On Canon bodies like the R7, 10-bit recording is
 * only offered in Canon Log 3 or HDR PQ; on iPhones, 10-bit video is either HDR (HLG) or
 * Apple Log. So: 10-bit, not HLG or PQ, from Canon or Apple → that maker's log.
 */
export function detectLogProfile({ make, bitDepth, transfer }: VideoStreamInfo): LogProfile | null {
  if (bitDepth < 10) return null;
  if (transfer === "arib-std-b67" || transfer === "smpte2084") return null;
  const maker = (make ?? "").toLowerCase();
  if (maker.includes("canon")) return "canon-log3";
  if (maker.includes("apple")) return "apple-log";
  return null;
}
