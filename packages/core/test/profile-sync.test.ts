import { describe, expect, it } from "vitest";
import { emptyProfile, mainBrandOf, mergeProfiles, parseProfile, setBrands, setProfile, teamMembers } from "../src/profile.js";
import { parseReport } from "../src/report.js";

describe("main camera", () => {
  it("falls back to the first brand for older profiles", () => {
    expect(mainBrandOf({ brands: ["sony", "canon"] })).toBe("sony");
    expect(mainBrandOf({})).toBeUndefined();
  });

  it("uses the marked one while it's among the brands", () => {
    expect(mainBrandOf({ brands: ["sony", "canon"], mainBrand: "canon" })).toBe("canon");
    expect(mainBrandOf({ brands: ["sony"], mainBrand: "canon" })).toBe("sony");
  });

  it("stays valid and first when brands change", () => {
    let p = setBrands(emptyProfile(), ["sony", "canon"], "canon", 10);
    expect(p).toMatchObject({ brands: ["canon", "sony"], mainBrand: "canon" });
    p = setBrands(p, ["canon", "sony", "nikon"], undefined, 20);
    expect(p).toMatchObject({ brands: ["canon", "sony", "nikon"], mainBrand: "canon" });
    // Removing the main one hands it to the next brand, not to nobody.
    p = setBrands(p, ["sony", "nikon"], undefined, 30);
    expect(p).toMatchObject({ brands: ["sony", "nikon"], mainBrand: "sony", updatedAt: { brands: 30, mainBrand: 30 } });
    p = setBrands(p, [], undefined, 40);
    expect(mainBrandOf(p)).toBeUndefined();
  });

  it("keeps an older profile's first brand as main when another is added", () => {
    const old = setProfile(emptyProfile(), { brands: ["nikon"] }, 5);
    expect(setBrands(old, ["nikon", "canon"])).toMatchObject({ brands: ["nikon", "canon"], mainBrand: "nikon" });
  });

  it("travels in a merge, the newer choice winning", () => {
    const base = setBrands(emptyProfile(), ["sony", "canon"], "sony", 10);
    const phone = setBrands(base, ["sony", "canon"], "canon", 20);
    expect(mainBrandOf(mergeProfiles(base, phone))).toBe("canon");
    expect(mainBrandOf(mergeProfiles(phone, base))).toBe("canon");
    // An older profile (no mainBrand) combined with a newer one keeps the newer choice.
    const old = setProfile(emptyProfile(), { brands: ["nikon", "canon"] }, 5);
    expect(mergeProfiles(old, phone).mainBrand).toBe("canon");
  });

  it("survives the repair of a damaged profile", () => {
    const p = { ...setBrands(emptyProfile(), ["sony", "canon"], "canon", 1), name: "x".repeat(200) };
    expect(parseProfile(p)?.mainBrand).toBe("canon");
  });
});

describe("team members", () => {
  it("ignores blank rows from older profiles", () => {
    const team = [
      { id: "a", name: "Ana", updatedAt: 1 },
      { id: "b", name: "  ", updatedAt: 1 },
      { id: "c", name: "Ion", updatedAt: 1, deleted: true },
    ];
    expect(teamMembers({ team }).map((m) => m.id)).toEqual(["a"]);
  });
});

describe("a report carrying the phone's profile", () => {
  const minimal = {
    format: "shooty-report",
    version: 1,
    sessionId: "abcd1234",
    createdAt: 1_781_420_400_000,
    utcOffsetMinutes: 180,
    app: { name: "shooty", version: "0.1.0", platform: "ios" },
  };
  const profile = setBrands(setProfile(emptyProfile(), { name: "Ana" }, 1), ["sony", "canon"], "canon", 1);

  it("keeps the profile, readable with parseProfile", () => {
    const report = parseReport(JSON.parse(JSON.stringify({ ...minimal, profile })));
    expect(parseProfile(report.profile)).toMatchObject({ name: "Ana", mainBrand: "canon" });
  });

  it("still parses older reports without one", () => {
    expect(parseReport(minimal).profile).toBeUndefined();
  });

  it("doesn't fail the report over a bad profile", () => {
    const report = parseReport({ ...minimal, profile: { hello: 1 } });
    expect(report.sessionId).toBe("abcd1234");
    expect(parseProfile(report.profile)).toBeNull();
  });
});
