import { describe, expect, it } from "vitest";
import { formatLocalDate, renderPathTemplate, sanitizeSegment } from "../src/paths.js";

describe("renderPathTemplate", () => {
  it("renders the default layout", () => {
    expect(
      renderPathTemplate("{date}/{seq} - {place}/{operator}", {
        date: "2026-06-14",
        seq: 2,
        place: "Church",
        operator: "Ana",
      }),
    ).toEqual(["2026-06-14", "02 - Church", "Ana"]);
  });

  it("supports seq width and drops empty segments", () => {
    expect(renderPathTemplate("{seq:3} {place}/{operator}", { seq: 7, place: "Venue", operator: undefined })).toEqual([
      "007 Venue",
    ]);
  });

  it("rejects unknown tokens", () => {
    expect(() => renderPathTemplate("{nope}", {})).toThrow(/Unknown template token/);
  });
});

describe("sanitizeSegment", () => {
  it.each([
    ["Bride's home", "Bride's home"],
    ['Stage: "Main"', "Stage- -Main-"],
    ["a/b\\c", "a-b-c"],
    ["trailing dots...", "trailing dots"],
    ["CON", "CON_"],
    ["  spaced   out  ", "spaced out"],
    ["Loca\u0074\u0326ie", "Locație"],
  ])("%j → %j", (input, expected) => expect(sanitizeSegment(input)).toBe(expected));
});

describe("formatLocalDate", () => {
  it("uses the given UTC offset", () => {
    const lateUtc = Date.UTC(2026, 5, 14, 22, 30);
    expect(formatLocalDate(lateUtc, 180)).toBe("2026-06-15");
    expect(formatLocalDate(lateUtc, 0)).toBe("2026-06-14");
  });

  it("gives an empty date for a place with no time yet instead of throwing", () => {
    expect(formatLocalDate(Number.POSITIVE_INFINITY, 180)).toBe("");
  });
});
