import { describe, expect, it } from "vitest";
import { parseReport, parseReportJson, ReportError } from "../src/report.js";

const minimal = {
  format: "shooty-report",
  version: 1,
  sessionId: "abcd1234",
  createdAt: 1_781_420_400_000,
  utcOffsetMinutes: 180,
  app: { name: "shooty", version: "0.1.0", platform: "android" },
};

describe("parseReport", () => {
  it("accepts a minimal report and fills in defaults", () => {
    const report = parseReport(minimal);
    expect(report).toMatchObject({ settings: {}, places: [], track: [], locationEvents: [], syncs: [], logs: [] });
  });

  it("parses JSON text", () => {
    expect(parseReportJson(JSON.stringify(minimal)).sessionId).toBe("abcd1234");
  });

  it("rejects future versions", () => {
    expect(() => parseReport({ ...minimal, version: 2 })).toThrow(ReportError);
  });

  it("rejects location events that point at unknown places", () => {
    const bad = { ...minimal, locationEvents: [{ type: "set", t: 1, placeId: "nope" }] };
    expect(() => parseReport(bad)).toThrow(/unknown place "nope"/);
  });

  it("rejects duplicate place ids and half coordinates", () => {
    const place = { id: "p", name: "Home", origin: "predefined" };
    expect(() => parseReport({ ...minimal, places: [place, place] })).toThrow(/duplicate place id/);
    expect(() => parseReport({ ...minimal, places: [{ ...place, lat: 44 }] })).toThrow(/together/);
  });

  it("validates sync and log events", () => {
    const report = parseReport({
      ...minimal,
      syncs: [
        { method: "qr", id: "s1", t: 1, cameraLabel: "A7 IV" },
        { method: "ocr", id: "s2", t: 2, displayed: "timecode", rawText: "14:02:11:05", timecode: "14:02:11:05" },
      ],
      logs: [{ id: "l1", t: 3, type: "good" }],
    });
    expect(report.syncs).toHaveLength(2);
    expect(() =>
      parseReport({ ...minimal, syncs: [{ method: "ocr", id: "s", t: 1, displayed: "timecode", rawText: "", timecode: "14:02" }] }),
    ).toThrow(ReportError);
  });
});
