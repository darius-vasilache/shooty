import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/i18n/index.js";
import { organize } from "../src/organize.js";
import { isValidTemplate } from "../src/paths.js";
import {
  builtInPresets,
  eventPresetSchema,
  parsePresetFile,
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
