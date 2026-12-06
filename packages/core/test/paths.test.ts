import { describe, expect, it } from "vitest";
import { fileNameTemplateProblem, formatLocalDate, isValidTemplate, renderFileName, renderPathTemplate, safeFileName, sanitizeSegment } from "../src/paths.js";

describe("safeFileName", () => {
  it("keeps a readable name and drops what file systems refuse", () => {
    expect(safeFileName("Nuntă Ana: 14/06")).toBe("Nuntă Ana- 14-06");
    expect(safeFileName("  Botez  ")).toBe("Botez");
  });

  it("falls back when nothing usable is left", () => {
    expect(safeFileName("")).toBe("Shooty");
    expect(safeFileName("///", "Event")).toBe("Event");
    expect(safeFileName("...")).toBe("Shooty");
  });
});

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

describe("file name templates", () => {
  const vars = { date: "2026-06-14", time: "13-52-10", seq: 3, place: "Biserica Sf. Nicolae", nr: 7, operator: "Ana", camera: "R7", event: "Nunta", original: "C88A3560" };

  it("renders a new name from the shot's details, keeping counters padded", () => {
    expect(renderFileName("{date}_{place}_{nr:4}", vars)).toBe("2026-06-14_Biserica Sf. Nicolae_0007");
    expect(renderFileName("{seq}-{nr:3} {original}", vars)).toBe("03-007 C88A3560");
    expect(renderFileName("{original}", vars)).toBe("C88A3560");
  });

  it("tidies separators left by empty values and never returns nothing", () => {
    expect(renderFileName("{date}_{operator}_{nr}", { ...vars, operator: undefined })).toBe("2026-06-14_7");
    expect(renderFileName("{operator}", { ...vars, operator: undefined })).toBe("C88A3560");
    expect(renderFileName("{place}/{nr}", vars)).toBe("Biserica Sf. Nicolae-7");
  });

  it("says when a template can't tell files apart or uses unknown tokens", () => {
    expect(fileNameTemplateProblem("{date}_{place}")).toBe("not-unique");
    expect(fileNameTemplateProblem("{date}_{lens}_{nr}")).toBe("invalid");
    expect(fileNameTemplateProblem("{date}_{nr:4}")).toBeNull();
    expect(isValidTemplate("{event}/{seq} - {place}")).toBe(true);
  });
});
