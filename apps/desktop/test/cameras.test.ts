import { organize, parseReport } from "@shooty/core";
import { expect, it } from "vitest";
import { assignCameras, renameCameras } from "../src/renderer/src/cameras.js";
import type { ScanResult, ScannedMedia } from "../src/shared/types.js";

it("recomputes time and place from the assigned camera, and transfers QR syncs with their photos", () => {
  const start = Date.UTC(2026, 5, 14, 10);
  const later = start + 3_600_000;
  const shot: ScannedMedia = {
    id: "shot", operatorId: "solo", fileName: "photo.jpg", kind: "photo", clock: "A:photo:utc",
    captureTime: start, timeBasis: "utc", timeSource: "metadata", cameraLabel: "A", hasGps: false, sizeBytes: 10,
  };
  const qr = { ...shot, id: "qr", clock: "B:photo:utc", cameraLabel: "B" };
  const scan: ScanResult = {
    media: [shot, qr], errors: [],
    syncs: [{ clock: qr.clock, cameraLabel: "B", mediaId: qr.id, cameraTime: start, phoneTime: later }],
  };
  const report = parseReport({
    format: "shooty-report", version: 1, sessionId: "test", createdAt: start, utcOffsetMinutes: 0,
    app: { name: "shooty", version: "1", platform: "ios" },
    track: [{ t: start, lat: 44, lon: 26 }, { t: later, lat: 45, lon: 27 }],
  });
  const result = (input: ScanResult) => organize({
    operators: [{ id: "solo", name: "Ana", reports: [report] }], media: input.media, syncPoints: input.syncs,
  }).assignments.find((a) => a.mediaId === "shot");
  const target = { id: "B", label: "B" };
  const overrides = new Map([["shot", target]]);
  expect(result(assignCameras(scan, overrides))).toMatchObject({ phoneTime: later, position: { lat: 45, lon: 27 } });
  overrides.clear();
  expect(result(assignCameras(scan, overrides))).toMatchObject({ phoneTime: start, position: { lat: 44, lon: 26 } });
  overrides.set("qr", { id: "new", label: "Camera 3" });
  expect(assignCameras(scan, overrides).syncs[0]).toMatchObject({ clock: "new:photo:utc", cameraLabel: "Camera 3" });
});

it("renames a camera body everywhere it appears, and leaves the others as the files say", () => {
  const file = (id: string, clock: string, cameraLabel: string) => ({ id, clock, cameraLabel }) as ScannedMedia;
  const scan = {
    media: [file("a", "Canon EOS R7#1:photo:naive-local", "Canon EOS R7"), file("b", "Canon EOS R7#1:video:utc", "Canon EOS R7"), file("c", "Apple iPhone#?:photo:utc", "iPhone")],
    syncs: [{ mediaId: "a", clock: "Canon EOS R7#1:photo:naive-local", cameraLabel: "Canon EOS R7", cameraTime: 0, phoneTime: 0 }],
    errors: [],
  } as unknown as ScanResult;
  const renamed = renameCameras(scan, { "Canon EOS R7#1": "R7 · Mihai" });
  expect(renamed.media.map((m) => m.cameraLabel)).toEqual(["R7 · Mihai", "R7 · Mihai", "iPhone"]);
  expect(renamed.syncs[0]!.cameraLabel).toBe("R7 · Mihai");
  expect(renameCameras(scan, {})).toBe(scan);
});

it("names a session after the folder the user brought, not the card's own folders", async () => {
  const { rootFolderName } = await import("../src/renderer/src/format.js");
  expect(rootFolderName("E:\\HLLYMLLY_APROAPE\\DCIM\\100CANON")).toBe("HLLYMLLY_APROAPE");
  expect(rootFolderName("/Volumes/Nunta Ioana/Ana/DCIM/100MSDCF")).toBe("Ana");
  expect(rootFolderName("E:\\DCIM")).toBe("");
  expect(rootFolderName("/Users/a/Shoots/Botez 2026")).toBe("Botez 2026");
});
