import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/i18n/index.js";
import { organize } from "../src/organize.js";
import { isValidTemplate } from "../src/paths.js";
import {
  builtInPresets,
  eventPresetSchema,
  parsePresetFile,
  parsePresetText,
  serializePreset,
  startSession,
  type EventPreset,
} from "../src/presets.js";
import { parseReport } from "../src/report.js";
import { at, photo, syncAt, WEDDING_TRACK } from "./fixtures.js";

describe("built-in presets", () => {
  it.each(LOCALES)("are valid and localized in %s", (locale) => {
    const presets = builtInPresets(locale);
    expect(presets.map((p) => p.id)).toEqual(["wedding", "festival", "session", "corporate", "travel"]);
    for (const p of presets) {
      expect(p.builtIn).toBe(true);
      expect(isValidTemplate(p.output.template!)).toBe(true);
    }
  });

  it("speaks Romanian", () => {
    const wedding = builtInPresets("ro")[0]!;
    expect(wedding.name).toBe("Nuntă");
    expect(wedding.places.map((p) => p.name)).toContain("Ședință foto");
  });
});

describe("preset validation", () => {
  const base = { id: "my-studio", name: "Studio", icon: "camera", color: "#FF453A" };

  it("fills defaults", () => {
    expect(eventPresetSchema.parse(base)).toMatchObject({ description: "", places: [], settings: {}, output: {}, builtIn: false });
  });

  it("rejects unknown icons, bad colors and unknown template tokens", () => {
    expect(() => eventPresetSchema.parse({ ...base, icon: "unicorn" })).toThrow();
    expect(() => eventPresetSchema.parse({ ...base, color: "red" })).toThrow();
    expect(() => eventPresetSchema.parse({ ...base, output: { template: "{place}/{nope}" } })).toThrow(/template/);
  });

  it("round-trips through a .shooty-preset file as the user's own preset", () => {
    const wedding = builtInPresets("en")[0]!;
    const copy = parsePresetFile(serializePreset(wedding));
    expect(copy).toEqual({ ...wedding, builtIn: false });
  });

  it("reads the phone's Share text, even wrapped by a share sheet or a chat app", () => {
    const wedding = builtInPresets("ro")[0]!;
    const shared = `Nuntă\n${serializePreset(wedding)}\n`;
    expect(parsePresetText(shared)).toEqual({ ...wedding, builtIn: false });
    expect(() => parsePresetText("hello")).toThrow();
    expect(() => parsePresetText('{"format":"other"}')).toThrow();
  });
});

describe("startSession", () => {
  const preset: EventPreset = builtInPresets("ro")[0]!;
  const input = startSession(preset, {
    sessionId: "nunta-0614",
    now: at(10),
    utcOffsetMinutes: 180,
    appVersion: "0.1.0",
    platform: "ios",
    operatorName: "Ana",
  });

  it("produces a valid report carrying the event and its places", () => {
    const report = parseReport(input);
    expect(report.event).toMatchObject({ presetId: "wedding", name: "Nuntă", icon: "rings" });
    expect(report.places.map((p) => p.name)).toEqual([
      "Pregătiri mireasă",
      "Pregătiri mire",
      "Ceremonie",
      "Ședință foto",
      "Petrecere",
    ]);
    expect(report.settings.radiusMeters).toBe(200);
  });

  it("lets a quick-pick place without coordinates name a group", () => {
    const ceremony = parseReport(input).places.find((p) => p.name === "Ceremonie")!;
    const report = parseReport({
      ...input,
      track: WEDDING_TRACK,
      locationEvents: [
        { type: "set", t: at(11, 15), placeId: ceremony.id },
        { type: "auto", t: at(13, 5) },
      ],
    });
    const plan = organize({
      operators: [{ id: "op1", reports: [report] }],
      media: [photo("church", at(12))],
      syncPoints: [syncAt(at(10))],
      locale: "ro",
    });
    expect(plan.groups[0]).toMatchObject({ name: "Ceremonie", kind: "predefined" });
  });
});

describe("a report as the phone writes it", () => {
  it("passes the computer's checks, with places, markers, clock syncs and the track", async () => {
    const { builtInPresets, startSession, parseReport, encodeSyncPayload, decodeSyncPayload } = await import("../src/index.js");
    const start = Date.UTC(2026, 5, 14, 9, 0);
    const s = startSession(builtInPresets("ro")[0]!, { sessionId: "Abc123xyz789", now: start, utcOffsetMinutes: 180, appVersion: "0.1.0", platform: "ios", operatorName: "Darius" });
    const report = parseReport({
      ...s,
      places: [...(s.places ?? []), { id: "place-x", name: "Biserica", origin: "manual", lat: 44.43, lon: 26.1 }],
      locationEvents: [{ type: "set", t: start + 60_000, placeId: "place-x" }],
      logs: [{ id: "log-1", t: start + 90_000, type: "marker" }],
      syncs: [{ method: "qr", id: "sync-1", t: start + 30_000 }],
      track: [{ t: start, lat: 44.43, lon: 26.1, accuracyMeters: 12 }],
    });
    expect(report.event?.name).toBe("Nuntă");
    expect(report.operator?.name).toBe("Darius");
    expect(decodeSyncPayload(encodeSyncPayload({ sessionId: report.sessionId, phoneTime: start + 30_000 }))).toEqual({ sessionId: "Abc123xyz789", phoneTime: start + 30_000 });
  });
});
