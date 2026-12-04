import { describe, expect, it } from "vitest";
import type { MediaItem } from "../src/organize.js";
import { organize } from "../src/organize.js";
import { at, report as fixtureReport } from "./fixtures.js";

const report = fixtureReport();

const MIN = 60_000;
const UTC_OFFSET = 180;

/** A camera with no sync photo, its clock in local time (UTC+3) and 2 min 30 s fast. */
const shot = (id: string, realTime: number): MediaItem => ({
  id,
  operatorId: "solo",
  kind: "photo",
  clock: "Canon EOS R7#1:photo:naive-local",
  captureTime: realTime + UTC_OFFSET * MIN + 150_000,
  timeBasis: "naive-local",
});

describe("a clock corrected by hand", () => {
  it("shifts the camera's times and stops warning that it isn't synced", () => {
    const media = [shot("a", at(12)), shot("b", at(12, 30))];
    const operators = [{ id: "solo", reports: [report] }];

    const before = organize({ operators, media });
    expect(before.assignments[0]!.phoneTime).toBe(at(12) + 150_000);
    expect(before.warnings.some((w) => w.code === "clock-not-synced")).toBe(true);

    const after = organize({ operators, media, clockOffsets: { "Canon EOS R7#1:photo:naive-local": 150_000 } });
    expect(after.assignments.map((a) => a.phoneTime)).toEqual([at(12), at(12, 30)]);
    expect(after.warnings.some((w) => w.code === "clock-not-synced")).toBe(false);
  });
});
