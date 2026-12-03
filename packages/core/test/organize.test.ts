import { describe, expect, it } from "vitest";
import { organize, UNKNOWN_GROUP_ID, type Plan } from "../src/organize.js";
import {
  at,
  CAMERA,
  CHURCH,
  distanceMeters,
  drive,
  FOREST,
  HOME,
  MIN,
  photo,
  report,
  stay,
  syncAt,
  VENUE,
} from "./fixtures.js";

const WEDDING_PHOTOS = [
  photo("home-1", at(10, 15)),
  photo("home-2", at(10, 45)),
  photo("drive-1", at(11, 8)),
  photo("church-1", at(12)),
  photo("forest-1", at(14)),
  photo("venue-1", at(15, 30)),
  photo("home-3", at(16, 45)),
];

const groupOf = (plan: Plan, mediaId: string) => {
  const groupId = plan.assignments.find((a) => a.mediaId === mediaId)!.groupId;
  return plan.groups.find((g) => g.id === groupId)!;
};
const names = (plan: Plan) => plan.groups.map((g) => g.name);

describe("organize: a wedding day", () => {
  const plan = organize({
    operators: [{ id: "op1", reports: [report()] }],
    media: WEDDING_PHOTOS,
    syncPoints: [syncAt(at(10, 5))],
  });

  it("creates one group per place, in shooting order", () => {
    expect(plan.groups.map((g) => g.mediaIds)).toEqual([
      ["home-1", "home-2", "drive-1", "home-3"],
      ["church-1"],
      ["forest-1"],
      ["venue-1"],
    ]);
    expect(plan.groups.map((g) => g.seq)).toEqual([1, 2, 3, 4]);
    expect(plan.groups.every((g) => g.kind === "auto")).toBe(true);
  });

  it("puts a return visit in the same group as the first visit", () => {
    expect(groupOf(plan, "home-3")).toBe(groupOf(plan, "home-1"));
  });

  it("attaches shots taken while driving to the nearest shot in time", () => {
    expect(plan.assignments.find((a) => a.mediaId === "drive-1")!.reason).toBe("transit");
  });

  it("corrects the camera clock with the sync point", () => {
    expect(plan.assignments.find((a) => a.mediaId === "church-1")!.phoneTime).toBe(at(12));
    expect(plan.warnings).toEqual([]);
  });

  it("names groups with fallbacks when there is no geocoder", () => {
    expect(names(plan)).toEqual(["Place 1", "Place 2", "Place 3", "Place 4"]);
  });
});

describe("organize: naming", () => {
  it("uses the offline geocoder and keeps names unique", () => {
    const plan = organize({
      operators: [{ id: "op1", reports: [report()] }],
      media: WEDDING_PHOTOS,
      syncPoints: [syncAt(at(10, 5))],
      geocode: () => "Bucharest",
    });
    expect(names(plan)).toEqual(["Bucharest", "Bucharest 2", "Bucharest 3", "Bucharest 4"]);
  });

  it("prefers predefined places, matching them by position", () => {
    const plan = organize({
      operators: [
        {
          id: "op1",
          reports: [report({ places: [{ id: "c", name: "Church", origin: "predefined", ...CHURCH, radiusMeters: 150 }] })],
        },
      ],
      media: WEDDING_PHOTOS,
      syncPoints: [syncAt(at(10, 5))],
    });
    const church = groupOf(plan, "church-1");
    expect(church).toMatchObject({ name: "Church", kind: "predefined", seq: 2 });
    expect(plan.assignments.find((a) => a.mediaId === "church-1")!.reason).toBe("place");
  });
});

describe("organize: manual location", () => {
  it("lets 'Set current location' override GPS until 'back to automatic'", () => {
    const plan = organize({
      operators: [
        {
          id: "op1",
          reports: [
            report({
              places: [{ id: "f", name: "Forest shoot", origin: "manual" }],
              locationEvents: [
                { type: "set", t: at(13, 25), placeId: "f" },
                { type: "auto", t: at(14, 35) },
              ],
            }),
          ],
        },
      ],
      media: [...WEDDING_PHOTOS, photo("forest-2", at(14, 20))],
      syncPoints: [syncAt(at(10, 5))],
    });
    const forest = groupOf(plan, "forest-1");
    expect(forest).toMatchObject({ name: "Forest shoot", kind: "manual", mediaIds: ["forest-1", "forest-2"] });
    expect(groupOf(plan, "venue-1").kind).toBe("auto");
  });
});

describe("organize: short stops", () => {
  it("turns a burst of shots at a brief stop into its own place", () => {
    const track = [
      ...stay(HOME, at(10), at(10, 30)),
      ...drive(HOME, VENUE, at(10, 30), at(11)),
      ...stay(VENUE, at(11), at(11, 3)), // 3 min: too short to be a stay
      ...drive(VENUE, FOREST, at(11, 3), at(11, 33)),
    ];
    const burst = [0, 0.5, 1, 1.5, 2, 2.5].map((m, i) => photo(`burst-${i}`, at(11) + m * MIN));
    const plan = organize({
      operators: [{ id: "op1", reports: [report({ track })] }],
      media: [photo("home-1", at(10, 10)), ...burst],
      syncPoints: [syncAt(at(10))],
    });
    const group = groupOf(plan, "burst-0");
    expect(group.mediaIds).toHaveLength(6);
    expect(distanceMeters(group.center!, VENUE)).toBeLessThan(50);
    expect(plan.assignments.find((a) => a.mediaId === "burst-0")!.reason).toBe("shots");
  });
});

describe("organize: unknowns and warnings", () => {
  it("sends shots without GPS to the unknown group, listed last", () => {
    const plan = organize({
      operators: [{ id: "op1", reports: [report()] }],
      media: [photo("early", at(8)), photo("home-1", at(10, 15))],
      syncPoints: [syncAt(at(10, 5))],
    });
    expect(plan.groups.at(-1)).toMatchObject({ id: UNKNOWN_GROUP_ID, name: "Unknown location", mediaIds: ["early"] });
    expect(plan.assignments.find((a) => a.mediaId === "early")!.reason).toBe("no-gps");
  });

  it("can leave shots between places unassigned", () => {
    const plan = organize({
      operators: [{ id: "op1", reports: [report()] }],
      media: WEDDING_PHOTOS,
      syncPoints: [syncAt(at(10, 5))],
      options: { transit: "unknown" },
    });
    expect(groupOf(plan, "drive-1").id).toBe(UNKNOWN_GROUP_ID);
    expect(plan.assignments.find((a) => a.mediaId === "drive-1")!.reason).toBe("unmatched");
  });

  it("falls back to the camera clock and warns when a camera was never synced", () => {
    const plan = organize({
      operators: [{ id: "op1", reports: [report()] }],
      media: [photo("church-1", at(12))],
    });
    expect(plan.warnings).toEqual([{ code: "clock-not-synced", clock: CAMERA, mediaCount: 1 }]);
    // Only the camera's 3 minutes of error remain.
    expect(plan.assignments[0]!.phoneTime).toBe(at(12, 3));
    expect(plan.groups).toHaveLength(1);
  });

  it("warns about media from an operator without reports", () => {
    const plan = organize({
      operators: [{ id: "op1", reports: [report()] }],
      media: [photo("x", at(12), "ghost")],
      syncPoints: [syncAt(at(10, 5))],
    });
    expect(plan.warnings).toContainEqual({ code: "unknown-operator", operatorId: "ghost", mediaCount: 1 });
    expect(plan.groups[0]!.id).toBe(UNKNOWN_GROUP_ID);
  });
});

describe("organize: teams", () => {
  it("gives the same place the same group across operators", () => {
    const secondCamera = "Canon EOS R6#998877:exif";
    // The second shooter goes straight from home to the venue.
    const secondTrack = [
      ...stay(HOME, at(10), at(11)),
      ...drive(HOME, VENUE, at(11), at(11, 30)),
      ...stay(VENUE, at(11, 30), at(16)),
    ];
    const plan = organize({
      operators: [
        { id: "op1", reports: [report()] },
        { id: "op2", reports: [report({ sessionId: "wedding-0614-b", track: secondTrack })] },
      ],
      media: [
        ...WEDDING_PHOTOS,
        photo("b-home", at(10, 30), "op2", secondCamera),
        photo("b-venue", at(15, 45), "op2", secondCamera),
      ],
      syncPoints: [syncAt(at(10, 5)), syncAt(at(10, 6), secondCamera)],
    });
    expect(groupOf(plan, "b-home")).toBe(groupOf(plan, "home-1"));
    expect(groupOf(plan, "b-venue")).toBe(groupOf(plan, "venue-1"));
    expect(plan.groups).toHaveLength(4);
  });
});
