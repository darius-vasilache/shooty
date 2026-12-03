import { describe, expect, it } from "vitest";
import { detectStays, positionAt } from "../src/track.js";
import { at, CHURCH, distanceMeters, FOREST, HOME, MIN, VENUE, WEDDING_TRACK } from "./fixtures.js";

describe("positionAt", () => {
  it("interpolates between close fixes", () => {
    const track = [
      { t: 0, lat: 0, lon: 0 },
      { t: MIN, lat: 0, lon: 0.001 },
    ];
    expect(positionAt(track, MIN / 2, 10 * MIN, 200)).toEqual({ lat: 0, lon: 0.0005 });
  });

  it("assumes the phone stayed put across a long gap when both fixes are at the same spot", () => {
    const track = [
      { t: 0, ...HOME },
      { t: 120 * MIN, ...HOME },
    ];
    expect(positionAt(track, 60 * MIN, 10 * MIN, 200)).toEqual(HOME);
  });

  it("returns null across a long gap between different places", () => {
    const track = [
      { t: 0, ...HOME },
      { t: 120 * MIN, ...FOREST },
    ];
    expect(positionAt(track, 60 * MIN, 10 * MIN, 200)).toBeNull();
  });

  it("uses the nearest fix just outside the track, and nothing further", () => {
    const track = [{ t: 0, ...HOME }];
    expect(positionAt(track, 5 * MIN, 10 * MIN, 200)).toEqual(HOME);
    expect(positionAt(track, 11 * MIN, 10 * MIN, 200)).toBeNull();
    expect(positionAt([], 0, 10 * MIN, 200)).toBeNull();
  });
});

describe("detectStays", () => {
  it("finds every stop of the wedding day and ignores the drives", () => {
    const stays = detectStays(WEDDING_TRACK, 200, 5 * MIN);
    const expected = [HOME, CHURCH, FOREST, VENUE, HOME];
    expect(stays).toHaveLength(expected.length);
    stays.forEach((s, i) => expect(distanceMeters(s.center, expected[i]!)).toBeLessThan(50));
    // The last fixes of the approach are already within the radius, so the stay starts slightly early.
    expect(stays[1]!.start).toBeGreaterThanOrEqual(at(11, 15));
    expect(stays[1]!.start).toBeLessThanOrEqual(at(11, 20));
  });
});
