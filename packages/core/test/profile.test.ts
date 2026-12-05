import { describe, expect, it } from "vitest";
import { decodeProfile, emptyProfile, encodeProfile, live, mergeProfiles, removeItem, setProfile, upsertItem, type ProfilePlace } from "../src/profile.js";

const T = 1_765_000_000_000;

describe("Shooty profile", () => {
  it("merges two devices field by field, the newest change winning, in any order", () => {
    let pc = setProfile(emptyProfile(), { name: "Darius", work: "alone", editor: "lightroom" }, T);
    let phone = setProfile(emptyProfile(), { name: "Darius V.", brands: ["canon", "apple"] }, T + 10);
    pc = setProfile(pc, { work: "team" }, T + 20);
    const ab = mergeProfiles(pc, phone);
    const ba = mergeProfiles(phone, pc);
    expect(ab).toEqual(ba);
    expect(ab).toMatchObject({ name: "Darius V.", work: "team", editor: "lightroom", brands: ["canon", "apple"] });
  });

  it("merges places item by item, removals included", () => {
    const studio = { id: "studio", name: "Studio", lat: 44.43, lon: 26.1, radiusMeters: 150 };
    let pc = { ...emptyProfile(), places: upsertItem<ProfilePlace>([], studio, T) };
    let phone = { ...emptyProfile(), places: upsertItem<ProfilePlace>(pc.places, { ...studio, name: "Studioul meu" }, T + 5) };
    phone = { ...phone, places: upsertItem<ProfilePlace>(phone.places, { id: "church", name: "Biserica", radiusMeters: 200 }, T + 6) };
    pc = { ...pc, places: removeItem(pc.places, "studio", T + 9) };
    const merged = mergeProfiles(pc, phone);
    expect(live(merged.places).map((p) => p.name)).toEqual(["Biserica"]);
  });

  it("travels as a QR code or a file and comes back the same", () => {
    const p = setProfile({ ...emptyProfile(), places: upsertItem<ProfilePlace>([], { id: "s", name: "Studio ș", lat: 44.4, lon: 26.1, radiusMeters: 100 }, T) }, { name: "Ana", avatar: "s1h0c1t0p0k0x0" }, T);
    const code = encodeProfile(p, T);
    expect(code.startsWith("SHOOTYPROFILE1:")).toBe(true);
    expect(code.length).toBeLessThan(2900);
    expect(decodeProfile(code)).toEqual(p);
    expect(decodeProfile(JSON.stringify(p))).toEqual(p);
    expect(decodeProfile("SHOOTYPROFILE1:%%%")).toBeNull();
    expect(decodeProfile("hello")).toBeNull();
  });
});
