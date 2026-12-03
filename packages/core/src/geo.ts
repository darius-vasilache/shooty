/** A WGS84 coordinate in decimal degrees. */
export interface LatLon {
  lat: number;
  lon: number;
}

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Great-circle distance in meters (haversine). */
export function distanceMeters(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Linear interpolation between two coordinates. Good enough for the short
 * distances between consecutive GPS fixes; does not handle the antimeridian.
 */
export function interpolate(a: LatLon, b: LatLon, fraction: number): LatLon {
  return {
    lat: a.lat + (b.lat - a.lat) * fraction,
    lon: a.lon + (b.lon - a.lon) * fraction,
  };
}

/** Weighted mean of coordinates (fine for areas a few km across). */
export function weightedCentroid(points: ReadonlyArray<{ position: LatLon; weight: number }>): LatLon {
  let lat = 0;
  let lon = 0;
  let total = 0;
  for (const { position, weight } of points) {
    lat += position.lat * weight;
    lon += position.lon * weight;
    total += weight;
  }
  if (total === 0) throw new Error("weightedCentroid: no weight");
  return { lat: lat / total, lon: lon / total };
}

export function centroid(points: readonly LatLon[]): LatLon {
  return weightedCentroid(points.map((position) => ({ position, weight: 1 })));
}
