import { describe, expect, it } from "vitest";
import { parsePresetText, serializePreset, type EventPreset } from "../src/presets.js";

describe("parsePresetText", () => {
  const samplePreset: EventPreset = {
    id: "botez-ana",
    name: "Botez Ana",
    description: "",
    icon: "camera",
    color: "#FF453A",
    places: [{ name: "Biserica", lat: 44.43, lon: 26.1, radiusMeters: 150 }],
    settings: {},
    output: {},
    builtIn: true,
  };

  it("round trip preserves preset except builtIn flag", () => {
    const parsed = parsePresetText(serializePreset(samplePreset));
    expect(parsed).toEqual({ ...samplePreset, builtIn: false });
  });

  it("parses share text wrapped with title and footer", () => {
    const wrapped = `My Favorite Preset\n${serializePreset(samplePreset)}\nSent from my iPhone`;
    const parsed = parsePresetText(wrapped);
    expect(parsed.id).toBe("botez-ana");
    expect(parsed.name).toBe("Botez Ana");
  });

  it("handles windows line endings", () => {
    const windowsVersion = serializePreset(samplePreset).replace(/\n/g, "\r\n");
    expect(parsePresetText(windowsVersion).id).toBe("botez-ana");
  });

  it("throws when no braces are found", () => {
    expect(() => parsePresetText("No JSON here")).toThrow(/No Shooty event type/);
  });

  it("throws when valid JSON is not a preset object", () => {
    expect(() => parsePresetText('{"hello": 1}')).toThrow();
  });

  it("throws when preset id contains invalid characters like capitals or spaces", () => {
    // A well-formed file whose only fault is the id, so the test fails for the right reason.
    const text = serializePreset({ ...samplePreset, id: "Botez Ana" });
    expect(() => parsePresetText(text)).toThrow(/id/);
  });
});
