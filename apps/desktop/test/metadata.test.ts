import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cameraIdentity, captureTime, filePosition, friendlyMake, friendlyModel, isPhoneMaker, parseExifDate, photoMetadata } from "../src/main/metadata.js";
import { safeTargetDir, uniquePath } from "../src/main/apply.js";
import { syncCandidates } from "../src/main/sync.js";

describe("parseExifDate", () => {
  it("keeps zone-less times naive", () => {
    expect(parseExifDate("2026:06:14 10:08:00")).toEqual({ time: Date.UTC(2026, 5, 14, 10, 8), basis: "naive-local" });
  });

  it("applies sub-seconds and zones", () => {
    expect(parseExifDate("2026:06:14 10:08:00.045+03:00")).toEqual({
      time: Date.UTC(2026, 5, 14, 7, 8, 0, 45),
      basis: "utc",
    });
    expect(parseExifDate("2026:06:14 10:08:00", "-05:00")!.time).toBe(Date.UTC(2026, 5, 14, 15, 8));
    expect(parseExifDate("2026:06:14 10:08:00Z")!.basis).toBe("utc");
  });

  it("rejects empty camera dates", () => {
    expect(parseExifDate("0000:00:00 00:00:00")).toBeNull();
    expect(parseExifDate(undefined)).toBeNull();
    expect(parseExifDate("yesterday")).toBeNull();
  });
});

describe("captureTime", () => {
  it("prefers the original capture time for photos", () => {
    const t = captureTime({ DateTimeOriginal: "2026:06:14 10:00:00", CreateDate: "2026:06:14 11:00:00" }, "photo");
    expect(t).toEqual({ time: Date.UTC(2026, 5, 14, 10), basis: "naive-local", source: "metadata" });
  });

  it("reads QuickTime CreateDate as UTC for video, and zoned dates first", () => {
    expect(captureTime({ CreateDate: "2026:06:14 07:00:00" }, "video")!.basis).toBe("utc");
    expect(
      captureTime({ CreationDateValue: "2026:06:14 10:00:00+03:00", CreateDate: "2026:06:14 09:00:00" }, "video")!.time,
    ).toBe(Date.UTC(2026, 5, 14, 7));
  });

  it("falls back to the file date", () => {
    expect(captureTime({ FileModifyDate: "2026:06:14 10:00:00+03:00" }, "photo")!.source).toBe("file");
  });
});

describe("cameraIdentity", () => {
  it("builds a stable key and a short label", () => {
    expect(cameraIdentity({ Make: "SONY", Model: "ILCE-7M4", SerialNumber: 4012345 })).toEqual({
      key: "SONY ILCE-7M4#4012345",
      label: "Sony α7 IV ·2345",
    });
    expect(cameraIdentity({ Make: "Canon", Model: "Canon EOS R6", InternalSerialNumber: "XYZ" }).label).toBe("Canon EOS R6 ·XYZ");
    expect(cameraIdentity({})).toEqual({ key: "#?", label: "" });
  });

  it("tells identical bodies apart by the owner name set in the camera when there's no serial", () => {
    const ana = cameraIdentity({ Make: "Canon", Model: "Canon EOS R6", OwnerName: "Ana" });
    const mihai = cameraIdentity({ Make: "Canon", Model: "Canon EOS R6", Artist: "Mihai" });
    expect(ana.key).not.toBe(mihai.key);
    expect(ana.label).toBe("Canon EOS R6 · Ana");
    // A serial wins: the owner name can change, the body can't.
    expect(cameraIdentity({ Make: "Canon", Model: "Canon EOS R6", SerialNumber: "123", OwnerName: "Ana" }).key).toBe("Canon Canon EOS R6#123");
  });

  it("treats every lens of a phone as the same camera", () => {
    const models = ["iPhone 15 Pro Max", "iPhone 15 Pro Max 120mm", "iPhone 15 Pro Max 13mm", "iPhone 15 Pro Max back triple camera 6.765mm f/1.78"];
    const keys = new Set(models.map((Model) => cameraIdentity({ Make: "Apple", Model }).key));
    expect(keys.size).toBe(1);
    expect(cameraIdentity({ Make: "Apple", Model: "iPhone 15 Pro Max 24mm" }).label).toBe("Apple iPhone 15 Pro Max");
    expect(cameraIdentity({ Make: "Canon", Model: "Canon EOS R7" }).label).toBe("Canon EOS R7");
  });
});

describe("photoMetadata", () => {
  it("keeps available lens and exposure details while ignoring invalid values", () => {
    expect(photoMetadata({ LensModel: "50mm f/1.8", FNumber: 1.8, ExposureTime: 0.008, ISO: 800 })).toEqual({
      lens: "50mm f/1.8",
      aperture: 1.8,
      exposureTime: 0.008,
      iso: 800,
    });
    expect(photoMetadata({ FNumber: 0, ExposureTime: "unknown", ISO: -1 })).toBeUndefined();
  });
});

// Paths are built with node:path so these hold on Windows ("C:\\d\\x") as on macOS and Linux ("/d/x").
const d = resolve("/d");

describe("safeTargetDir", () => {
  it("keeps targets inside the destination", () => {
    expect(safeTargetDir(d, ["01 - Home"])).toBe(join(d, "01 - Home"));
    expect(safeTargetDir(d, ["..", "x"])).toBe(join(d, "x"));
    expect(safeTargetDir(d, ["../../etc"])).toBe(join(d, "..-..-etc"));
    expect(safeTargetDir(d, ["..\\..\\Windows"])).toBe(join(d, "..-..-Windows"));
  });
});

describe("uniquePath", () => {
  it("adds a counter while the name is taken", () => {
    const taken = new Set([join(d, "IMG.CR3"), join(d, "IMG (2).CR3")]);
    expect(uniquePath(d, "IMG.CR3", (p) => taken.has(p))).toBe(join(d, "IMG (3).CR3"));
  });
});

describe("syncCandidates", () => {
  const photo = (id: string, minutes: number, clock = "cam") => ({
    id,
    operatorId: "op",
    kind: "photo" as const,
    clock,
    captureTime: minutes * 60_000,
    timeBasis: "utc" as const,
  });

  it("checks each camera's first and last shots and those near a recorded QR sync", () => {
    const media = Array.from({ length: 100 }, (_, i) => photo(`p${i}`, i * 10));
    const report = { utcOffsetMinutes: 0, sessionId: "s", syncs: [{ method: "qr", id: "q", t: 500 * 60_000 }] };
    const ids = syncCandidates(media, { op: [report as never] }).map((m) => m.id);
    expect(ids).toContain("p0");
    expect(ids).toContain("p99");
    expect(ids).toContain("p50");
    expect(ids).not.toContain("p30");
  });
});

describe("syncCandidates without a report", () => {
  it("doesn't open any file for a shooter who has no phone report", () => {
    const media = Array.from({ length: 30 }, (_, i) => ({
      id: `p${i}`,
      operatorId: "solo",
      kind: "photo" as const,
      clock: "cam",
      captureTime: i * 60_000,
      timeBasis: "naive-local" as const,
    }));
    expect(syncCandidates(media, {})).toEqual([]);
  });
});

describe("file GPS and phone clocks", () => {
  it("reads signed coordinates and ignores empty ones", () => {
    expect(filePosition({ GPSLatitude: -33.8568, GPSLongitude: -70.5 })).toEqual({ lat: -33.8568, lon: -70.5 });
    expect(filePosition({ GPSLatitude: 0, GPSLongitude: 0 })).toBeUndefined();
    expect(filePosition({ GPSLatitude: "44.4" })).toBeUndefined();
  });

  it("knows phones from cameras", () => {
    expect(isPhoneMaker("Apple")).toBe(true);
    expect(isPhoneMaker("samsung")).toBe(true);
    expect(isPhoneMaker("Canon")).toBe(false);
    expect(isPhoneMaker(undefined)).toBe(false);
  });
});

describe("camera names as people say them", () => {
  it("turns maker codes into the names on the box", () => {
    expect(friendlyModel("SONY", "ILCE-7M4")).toBe("α7 IV");
    expect(friendlyModel("SONY", "ILCE-7RM5")).toBe("α7R V");
    expect(friendlyModel("SONY", "ILCE-7SM3")).toBe("α7S III");
    expect(friendlyModel("SONY", "ILCE-6700")).toBe("α6700");
    expect(friendlyModel("SONY", "ILME-FX3")).toBe("FX3");
    expect(friendlyModel("SONY", "DSC-RX100M7")).toBe("RX100 VII");
    expect(friendlyModel("NIKON CORPORATION", "NIKON Z 6_2")).toBe("Z6 II");
    expect(friendlyModel("NIKON CORPORATION", "NIKON Z 8")).toBe("Z8");
    expect(friendlyModel("Canon", "Canon EOS R7")).toBe("Canon EOS R7");
    expect(friendlyMake("NIKON CORPORATION")).toBe("Nikon");
    expect(cameraIdentity({ Make: "SONY", Model: "ILCE-7M4", SerialNumber: "4012345" }).label).toBe("Sony α7 IV ·2345");
    expect(cameraIdentity({ Make: "Canon", Model: "Canon EOS R7" }).label).toBe("Canon EOS R7");
    expect(cameraIdentity({ Make: "Apple", Model: "iPhone 15 Pro Max" }).label).toBe("Apple iPhone 15 Pro Max");
  });
});
