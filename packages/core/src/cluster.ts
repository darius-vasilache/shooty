import { distanceMeters, type LatLon } from "./geo.js";

export const NOISE = -1;

/**
 * DBSCAN over geographic points. Returns a cluster label per item (0, 1, …)
 * or `NOISE`. With `minPoints = 1` this is single-linkage grouping: every
 * point ends up in a cluster.
 *
 * O(n²); fine for the few thousand points a shoot produces.
 */
export function dbscan<T>(
  items: readonly T[],
  position: (item: T) => LatLon,
  epsMeters: number,
  minPoints: number,
): number[] {
  const positions = items.map(position);
  const labels = new Array<number>(items.length).fill(Number.NaN);
  const neighbours = (i: number): number[] => {
    const out: number[] = [];
    for (let j = 0; j < positions.length; j++) {
      if (distanceMeters(positions[i]!, positions[j]!) <= epsMeters) out.push(j);
    }
    return out;
  };

  let cluster = 0;
  for (let i = 0; i < items.length; i++) {
    if (!Number.isNaN(labels[i]!)) continue;
    const seeds = neighbours(i);
    if (seeds.length < minPoints) {
      labels[i] = NOISE;
      continue;
    }
    labels[i] = cluster;
    const queue = seeds.filter((j) => j !== i);
    const queued = new Set(seeds);
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const j = queue[cursor]!;
      if (labels[j] === NOISE) labels[j] = cluster;
      if (!Number.isNaN(labels[j]!)) continue;
      labels[j] = cluster;
      const more = neighbours(j);
      if (more.length < minPoints) continue;
      for (const neighbour of more) {
        if (queued.has(neighbour)) continue;
        queued.add(neighbour);
        queue.push(neighbour);
      }
    }
    cluster++;
  }
  return labels;
}
