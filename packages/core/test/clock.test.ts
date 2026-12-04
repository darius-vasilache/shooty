import { describe, expect, it } from "vitest";
import { buildClockModel, unsyncedToPhoneTime } from "../src/clock.js";
import { decodeSyncPayload, encodeSyncPayload } from "../src/qr.js";

describe("buildClockModel", () => {
  it("applies a constant offset from one sync", () => {
    const model = buildClockModel([{ cameraTime: 1000, phoneTime: 400 }]);
    expect(model(5000)).toBe(4400);
  });

  it("interpolates drift between syncs and holds the nearest offset outside them", () => {
    // Offset grows from -600 to -500 over 10 000 ms of camera time.
    const model = buildClockModel([
      { cameraTime: 10_000, phoneTime: 9_400 },
      { cameraTime: 20_000, phoneTime: 19_500 },
    ]);
    expect(model(15_000)).toBe(14_450);
    expect(model(0)).toBe(-600);
    expect(model(30_000)).toBe(29_500);
  });

  it("refuses to build without sync points", () => {
    expect(() => buildClockModel([])).toThrow();
  });
});

describe("unsyncedToPhoneTime", () => {
  it("removes the phone's UTC offset from naive local times", () => {
    expect(unsyncedToPhoneTime(3 * 3_600_000, "naive-local", 180)).toBe(0);
    expect(unsyncedToPhoneTime(3 * 3_600_000, "utc", 180)).toBe(3 * 3_600_000);
  });
});

describe("sync QR payload", () => {
  it("round-trips", () => {
    const payload = { sessionId: "wedding-0614", phoneTime: 1_781_420_400_123 };
    expect(decodeSyncPayload(encodeSyncPayload(payload))).toEqual(payload);
  });

  it.each(["", "hello", "shooty:v2:abcd:1", "shooty:v1:ab:1", "shooty:v1:abcd:-1", "shooty:v1:abcd:1:2", "shooty:v1:abcd:1e9"])(
    "rejects %j",
    (text) => expect(decodeSyncPayload(text)).toBeNull(),
  );
});
