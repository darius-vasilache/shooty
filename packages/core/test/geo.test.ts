import { describe, expect, it } from "vitest";
import { centroid, distanceMeters } from "../src/geo.js";
import { dbscan, NOISE } from "../src/cluster.js";

describe("distanceMeters", () => {
  it("measures a known distance (Bucharest → Cluj ≈ 324 km)", () => {
    const d = distanceMeters({ lat: 44.4268, lon: 26.1025 }, { lat: 46.7712, lon: 23.6236 });
    expect(d / 1000).toBeCloseTo(324, -1);
  });

  it("is zero for the same point", () => {
    expect(distanceMeters({ lat: 1, lon: 2 }, { lat: 1, lon: 2 })).toBe(0);
  });
});

describe("centroid", () => {
  it("averages points", () => {
    expect(centroid([{ lat: 0, lon: 0 }, { lat: 2, lon: 4 }])).toEqual({ lat: 1, lon: 2 });
  });
});

describe("dbscan", () => {
  const a = { lat: 44.4, lon: 26.1 };
  const near = (p: typeof a, meters: number) => ({ lat: p.lat + meters / 111_000, lon: p.lon });

  it("groups nearby points and marks isolated ones as noise", () => {
    const points = [a, near(a, 20), near(a, 40), near(a, 5000)];
    expect(dbscan(points, (p) => p, 100, 2)).toEqual([0, 0, 0, NOISE]);
  });

  it("puts every point in a cluster when minPoints is 1", () => {
    const points = [a, near(a, 5000), near(a, 5050)];
    expect(dbscan(points, (p) => p, 100, 1)).toEqual([0, 1, 1]);
  });
});
