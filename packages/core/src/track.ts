import { centroid, distanceMeters, interpolate, type LatLon } from "./geo.js";

export interface TrackPoint extends LatLon {
  /** Phone time, epoch milliseconds. */
  t: number;
  accuracyMeters?: number | undefined;
}

/**
 * Where the phone was at time `t`.
 *
 * - Between two fixes no more than `maxGapMs` apart: linear interpolation.
 * - Between two fixes further apart, but within `stationaryRadiusMeters` of
 *   each other: the phone is assumed not to have moved (the OS often stops
 *   reporting while stationary), so the earlier fix is used.
 * - Otherwise: the nearest fix, if it is within `maxGapMs` of `t`.
 *
 * `track` must be sorted by `t`.
 */
export function positionAt(
  track: readonly TrackPoint[],
  t: number,
  maxGapMs: number,
  stationaryRadiusMeters: number,
): LatLon | null {
  if (track.length === 0) return null;

  // First index whose time is > t.
  let lo = 0;
  let hi = track.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track[mid]!.t <= t) lo = mid + 1;
    else hi = mid;
  }
  const before = lo > 0 ? track[lo - 1] : undefined;
  const after = lo < track.length ? track[lo] : undefined;

  if (before && after) {
    const span = after.t - before.t;
    if (span <= maxGapMs) {
      return interpolate(before, after, span === 0 ? 0 : (t - before.t) / span);
    }
    if (distanceMeters(before, after) <= stationaryRadiusMeters) {
      return { lat: before.lat, lon: before.lon };
    }
  }

  let best: TrackPoint | undefined;
  for (const p of [before, after]) {
    if (!p || Math.abs(p.t - t) > maxGapMs) continue;
    if (!best || Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
  }
  return best ? { lat: best.lat, lon: best.lon } : null;
}

/** A period during which the phone stayed within a radius. */
export interface Stay {
  start: number;
  end: number;
  center: LatLon;
  pointCount: number;
}

/**
 * Classic stay-point detection: starting from an anchor fix, extend while
 * fixes stay within `radiusMeters` of the anchor; if the span lasts at least
 * `minDwellMs`, it is a stay. `track` must be sorted by `t`.
 */
export function detectStays(
  track: readonly TrackPoint[],
  radiusMeters: number,
  minDwellMs: number,
): Stay[] {
  const stays: Stay[] = [];
  let i = 0;
  while (i < track.length) {
    const anchor = track[i]!;
    let j = i + 1;
    while (j < track.length && distanceMeters(anchor, track[j]!) <= radiusMeters) j++;
    const last = track[j - 1]!;
    if (last.t - anchor.t >= minDwellMs) {
      const points = track.slice(i, j);
      stays.push({ start: anchor.t, end: last.t, center: centroid(points), pointCount: points.length });
      i = j;
    } else {
      i++;
    }
  }
  return stays;
}
