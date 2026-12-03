import { describe, expect, it } from "vitest";
import { countBucket, durationBucket, validateTelemetryEvent } from "../src/telemetry.js";

const app = { surface: "desktop", platform: "macos", version: "0.1.0" };

describe("telemetry", () => {
  it("accepts allowed events", () => {
    const event = {
      name: "organize_applied",
      app,
      files: "1000-4999",
      groups: "1-9",
      operators: "1-9",
      output: "both",
      editors: ["resolve"],
      undone: false,
    };
    expect(validateTelemetryEvent(event)).toEqual(event);
  });

  it("rejects any field that is not on the list", () => {
    expect(validateTelemetryEvent({ name: "app_opened", app, lat: 44.4 })).toBeNull();
    expect(validateTelemetryEvent({ name: "app_opened", app: { ...app, deviceId: "x" } })).toBeNull();
  });

  it("rejects exact counts, free-text errors and unknown events", () => {
    expect(validateTelemetryEvent({ name: "organize_applied", app, files: 1234 })).toBeNull();
    expect(validateTelemetryEvent({ name: "error", app, code: "Failed to open /Users/ana/x" })).toBeNull();
    expect(validateTelemetryEvent({ name: "location", app })).toBeNull();
  });

  it("buckets counts and durations", () => {
    expect([0, 1, 9, 10, 499, 500, 4999, 5000].map(countBucket)).toEqual([
      "0",
      "1-9",
      "1-9",
      "10-99",
      "100-499",
      "500-999",
      "1000-4999",
      "5000+",
    ]);
    expect([0, 3_600_000, 7 * 3_600_000, 13 * 3_600_000].map(durationBucket)).toEqual(["<1h", "1-3h", "6-12h", "12h+"]);
  });
});
