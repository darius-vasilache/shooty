import { describe, expect, it } from "vitest";
import { clampRadius, decodeProfile, emptyProfile, encodeProfile, live, mergeProfiles, parseProfile, profileFitsQr, removeItem, setProfile, upsertItem, type ProfilePlace } from "../src/profile.js";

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

describe("Profile repair", () => {
  const base = () => ({ ...emptyProfile(), name: "Darius", updatedAt: { name: 1 } });

  it("keeps the profile when one place has a radius too big (a rough phone fix)", () => {
    const p = { ...base(), places: [{ id: "a", name: "Church", lat: 45, lon: 25, radiusMeters: 12000, updatedAt: 1 }] };
    const parsed = parseProfile(p);
    expect(parsed?.name).toBe("Darius");
    expect(parsed?.places[0]?.radiusMeters).toBe(5000);
  });

  it("shortens names over 80 characters instead of losing everything", () => {
    const long = "x".repeat(120);
    const p = { ...base(), name: long, team: [{ id: "m", name: long, updatedAt: 1 }], cameras: [{ id: "c", label: "R6", nickname: long, updatedAt: 1 }] };
    const parsed = parseProfile(p);
    expect(parsed?.name).toHaveLength(80);
    expect(parsed?.team[0]?.name).toHaveLength(80);
    expect(parsed?.cameras[0]?.nickname).toHaveLength(80);
  });

  it("drops only the item that can't be repaired", () => {
    const p = { ...base(), places: [{ id: "", name: "No id", radiusMeters: 100, updatedAt: 1 }, { id: "ok", name: "Hall", radiusMeters: 100, updatedAt: 1 }] };
    expect(parseProfile(p)?.places.map((x) => x.id)).toEqual(["ok"]);
  });

  it("still refuses something that isn't a profile", () => {
    expect(parseProfile({ format: "other", version: 1 })).toBeNull();
    expect(parseProfile("hello")).toBeNull();
  });

  it("clamps a radius and rounds coordinates in the QR text", () => {
    expect(clampRadius(3)).toBe(25);
    expect(clampRadius(9000)).toBe(5000);
    const p = { ...base(), places: [{ id: "a", name: "A", lat: 45.123456789, lon: 25.987654321, radiusMeters: 100, updatedAt: 1 }] };
    const text = encodeProfile(p);
    expect(profileFitsQr(text)).toBe(true);
    expect(decodeProfile(text)?.places[0]).toMatchObject({ lat: 45.123457, lon: 25.987654 });
  });
});
