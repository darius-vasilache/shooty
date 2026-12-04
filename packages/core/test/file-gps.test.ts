import { describe, expect, it } from "vitest";
import type { MediaItem } from "../src/organize.js";
import { organize, UNKNOWN_GROUP_ID } from "../src/organize.js";
import { at, CHURCH, FOREST, HOME } from "./fixtures.js";

/** An iPhone clip: GPS in the file, a self-setting clock (UTC instant). */
const phoneClip = (id: string, phoneTime: number, position: MediaItem["position"]): MediaItem => ({
  id,
  operatorId: "solo",
  kind: "video",
  clock: "Apple iPhone 15 Pro Max#?:video:utc",
  captureTime: phoneTime,
  timeBasis: "utc",
  trustedClock: true,
  ...(position ? { position } : {}),
});

describe("GPS stored in the files", () => {
  it("places phone clips by their own GPS when there is no phone report", () => {
    const media = [
      ...[0, 2, 4, 6, 8].map((m) => phoneClip(`h${m}`, at(10, m), HOME)),
      ...[0, 2, 4, 6, 8].map((m) => phoneClip(`f${m}`, at(14, m), FOREST)),
    ];
    const plan = organize({ operators: [{ id: "solo", name: "Darius", reports: [] }], media });
    const groups = plan.groups.filter((g) => g.id !== UNKNOWN_GROUP_ID);
    expect(groups).toHaveLength(2);
    expect(groups[0]!.mediaIds).toEqual(["h0", "h2", "h4", "h6", "h8"]);
    expect(groups[1]!.mediaIds).toEqual(["f0", "f2", "f4", "f6", "f8"]);
    expect(plan.assignments.every((a) => a.positionSource === "file")).toBe(true);
  });

  it("makes a place from a couple of clips with GPS (no burst of five needed)", () => {
    const media = [phoneClip("h1", at(11, 5), HOME), phoneClip("h2", at(11, 7), HOME), phoneClip("f1", at(14, 10), FOREST), phoneClip("f2", at(14, 12), FOREST)];
    const plan = organize({ operators: [{ id: "solo", name: "Darius", reports: [] }], media });
    expect(plan.groups.map((g) => g.mediaIds)).toEqual([
      ["h1", "h2"],
      ["f1", "f2"],
    ]);
  });

  it("doesn't call a phone's clock unsynced", () => {
    const plan = organize({ operators: [{ id: "solo", name: "Darius", reports: [] }], media: [phoneClip("a", at(10), HOME)] });
    expect(plan.warnings.filter((w) => w.code === "clock-not-synced")).toEqual([]);
  });

  it("leaves a camera shot with no location of its own for the user to check", () => {
    const camera: MediaItem = { id: "cam", operatorId: "solo", kind: "photo", clock: "Canon EOS R7#1:photo:utc", captureTime: at(14, 3), timeBasis: "utc" };
    const media = [...[0, 2, 4, 6, 8].map((m) => phoneClip(`c${m}`, at(11, m), CHURCH)), ...[0, 2, 4, 6, 8].map((m) => phoneClip(`f${m}`, at(14, m), FOREST)), camera];
    const plan = organize({ operators: [{ id: "solo", name: "Darius", reports: [] }], media });
    const a = plan.assignments.find((x) => x.mediaId === "cam")!;
    // Guessing from the nearest clip in time could be wrong; the review's "To check" asks instead.
    expect(a.reason).toBe("no-gps");
    expect(a.groupId).toBe(UNKNOWN_GROUP_ID);
  });
});

describe("places added on the computer", () => {
  it("catch files within their radius, and report their group id", () => {
    const media = [phoneClip("a", at(11), CHURCH), phoneClip("b", at(11, 5), CHURCH)];
    const plan = organize({
      operators: [{ id: "solo", name: "Darius", reports: [] }],
      media,
      places: [{ id: "mine", name: "Biserica Sf. Nicolae", origin: "manual", lat: CHURCH.lat, lon: CHURCH.lon, radiusMeters: 150 }],
    });
    const id = plan.placeIds["mine"]!;
    const group = plan.groups.find((g) => g.id === id)!;
    expect(group.name).toBe("Biserica Sf. Nicolae");
    expect(group.mediaIds).toEqual(["a", "b"]);
    expect(plan.assignments.map((x) => x.reason)).toEqual(["place", "place"]);
  });
});
