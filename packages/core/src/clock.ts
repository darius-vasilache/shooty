/**
 * How a camera timestamp should be read when no sync point exists.
 *
 * - `naive-local`: wall-clock time with no zone (EXIF `DateTimeOriginal`),
 *   expressed as if it were UTC epoch ms.
 * - `utc`: a real UTC instant (e.g. a correctly written MP4 `creation_time`).
 */
export type TimeBasis = "naive-local" | "utc";

/**
 * One observation pairing a camera timestamp with the phone time at the same
 * instant — from a photographed/filmed Shooty QR code, or an OCR reading of
 * the camera's screen.
 */
export interface SyncPoint {
  /**
   * Clock domain the camera time belongs to. One camera body can have several
   * (e.g. photo EXIF in local time and video metadata in UTC), so the desktop
   * app picks keys such as `"Sony ILCE-7M4#1234567:exif"`.
   */
  clock: string;
  cameraTime: number;
  /** Phone time, epoch milliseconds. */
  phoneTime: number;
}

export type ClockModel = (cameraTime: number) => number;

/**
 * Maps camera time to phone time from one or more sync points.
 *
 * One point gives a constant offset. Several points give a piecewise-linear
 * offset (absorbing clock drift) between them, and the nearest point's
 * offset outside them; extrapolating drift would amplify measurement noise.
 */
export function buildClockModel(points: ReadonlyArray<Pick<SyncPoint, "cameraTime" | "phoneTime">>): ClockModel {
  if (points.length === 0) throw new Error("buildClockModel: no sync points");
  const sorted = [...points]
    .sort((a, b) => a.cameraTime - b.cameraTime)
    .map((p) => ({ c: p.cameraTime, o: p.phoneTime - p.cameraTime }));
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;

  return (cameraTime) => {
    if (cameraTime <= first.c) return cameraTime + first.o;
    if (cameraTime >= last.c) return cameraTime + last.o;
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i]!;
      const b = sorted[i + 1]!;
      if (cameraTime >= a.c && cameraTime <= b.c) {
        const span = b.c - a.c;
        const f = span === 0 ? 0 : (cameraTime - a.c) / span;
        return cameraTime + a.o + (b.o - a.o) * f;
      }
    }
    return cameraTime + last.o; // unreachable
  };
}

/** Fallback when a clock has no sync point: trust the camera clock as set. */
export function unsyncedToPhoneTime(cameraTime: number, basis: TimeBasis, utcOffsetMinutes: number): number {
  return basis === "utc" ? cameraTime : cameraTime - utcOffsetMinutes * 60_000;
}
