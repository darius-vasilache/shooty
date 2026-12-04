import { describe, expect, it } from "vitest";
import { appleLogToLinear, canonLog3ToLinear, detectLogProfile, linearToDisplay, logToDisplayLut } from "../src/log.js";

describe("log curves", () => {
  it("Canon Log 3 puts a grey card near 34 % code value", () => {
    // Canon's published 18 % grey for C-Log3 is ~34–35 % code value.
    expect(canonLog3ToLinear(0.343)).toBeGreaterThan(0.16);
    expect(canonLog3ToLinear(0.343)).toBeLessThan(0.22);
  });

  it("Apple Log puts a grey card near 49 % code value", () => {
    expect(appleLogToLinear(0.4884)).toBeCloseTo(0.18, 2);
  });

  it("is continuous where the formulas change pieces", () => {
    for (const x of [0.097465473, 0.15277891]) expect(Math.abs(canonLog3ToLinear(x - 1e-6) - canonLog3ToLinear(x + 1e-6))).toBeLessThan(1e-3);
    const pt = 47.28711236 * (0.01 + 0.05641088) ** 2;
    expect(Math.abs(appleLogToLinear(pt - 1e-6) - appleLogToLinear(pt + 1e-6))).toBeLessThan(1e-3);
  });

  it("shows grey card as a normal mid-grey and keeps highlights below white", () => {
    expect(linearToDisplay(0.18)).toBeGreaterThan(0.38);
    expect(linearToDisplay(0.18)).toBeLessThan(0.45);
    expect(linearToDisplay(8)).toBeLessThanOrEqual(1);
    expect(linearToDisplay(0)).toBe(0);
  });

  it("builds tables that only ever brighten upward", () => {
    for (const profile of ["canon-log3", "apple-log"] as const) {
      const lut = logToDisplayLut(profile);
      for (let i = 1; i < 256; i++) expect(lut[i]!).toBeGreaterThanOrEqual(lut[i - 1]!);
      expect(lut[255]).toBeGreaterThan(240);
    }
  });
});

describe("detectLogProfile", () => {
  it("reads 10-bit non-HDR Canon and Apple clips as log", () => {
    expect(detectLogProfile({ make: "Canon", bitDepth: 10, transfer: "bt709" })).toBe("canon-log3");
    expect(detectLogProfile({ make: "Canon", bitDepth: 10 })).toBe("canon-log3");
    expect(detectLogProfile({ make: "Apple", bitDepth: 10 })).toBe("apple-log");
  });

  it("leaves HDR, 8-bit and unknown makers alone", () => {
    expect(detectLogProfile({ make: "Apple", bitDepth: 10, transfer: "arib-std-b67" })).toBeNull();
    expect(detectLogProfile({ make: "Canon", bitDepth: 10, transfer: "smpte2084" })).toBeNull();
    expect(detectLogProfile({ make: "Canon", bitDepth: 8 })).toBeNull();
    expect(detectLogProfile({ make: "Sony", bitDepth: 10 })).toBeNull();
  });
});
