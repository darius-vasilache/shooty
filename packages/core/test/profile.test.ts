import { describe, expect, it } from "vitest";
import { allEventTypes, builtInPresets, eventPresetSchema, type EventPreset } from "../src/presets.js";
import {
  adoptEventTypes,
  clampRadius,
  decodeProfile,
  dropEventType,
  emptyProfile,
  encodeProfile,
  hasOwnVersion,
  live,
  mergeProfiles,
  parseProfile,
  profileFitsQr,
  removeItem,
  saveEventType,
  setProfile,
  upsertItem,
  userEventTypes,
  type ProfilePlace,
} from "../src/profile.js";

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

describe("Event types in the profile", () => {
  const wedding = () => builtInPresets("en")[0]!;
  const mine = (id: string, name: string): EventPreset =>
    eventPresetSchema.parse({ id, name, icon: "camera", color: "#FF453A", places: [{ name: "Hall", lat: 44.4, lon: 26.1, radiusMeters: 80 }] });

  it("reads a profile from an older version (no event types) as an empty list", () => {
    const old: Record<string, unknown> = { ...emptyProfile(), name: "Ana" };
    delete old.eventTypes;
    expect(parseProfile(old)?.eventTypes).toEqual([]);
  });

  it("merges item by item in any order: a change to a built-in, a new one, a deletion", () => {
    let pc = { ...emptyProfile(), eventTypes: saveEventType([], mine("custom-a", "Baptism"), T) };
    let phone = { ...emptyProfile(), eventTypes: saveEventType([], { ...wedding(), name: "Big wedding" }, T + 5) };
    phone = { ...phone, eventTypes: saveEventType(phone.eventTypes, mine("custom-b", "Concert"), T + 6) };
    pc = { ...pc, eventTypes: dropEventType(pc.eventTypes, "custom-a", T + 9) };
    const ab = mergeProfiles(pc, phone);
    const byId = (p: typeof ab) => [...p.eventTypes].sort((x, y) => x.id.localeCompare(y.id));
    expect(byId(mergeProfiles(phone, pc))).toEqual(byId(ab));
    expect(userEventTypes(ab).map((p) => p.name).sort()).toEqual(["Big wedding", "Concert"]);
    // The changed built-in replaces Shooty's own (same id), still marked built-in.
    const list = allEventTypes("en", userEventTypes(ab));
    expect(list[0]).toMatchObject({ id: "wedding", name: "Big wedding", builtIn: true });
    expect(list.filter((p) => !p.builtIn).map((p) => p.name)).toEqual(["Concert"]);
  });

  it("puts a built-in back on the other device too", () => {
    const changed = { ...emptyProfile(), eventTypes: saveEventType([], { ...wedding(), name: "Big wedding" }, T) };
    const putBack = { ...changed, eventTypes: dropEventType(changed.eventTypes, "wedding", T + 1) };
    const merged = mergeProfiles(changed, putBack);
    expect(hasOwnVersion(merged, "wedding")).toBe(false);
    expect(allEventTypes("en", userEventTypes(merged))[0]?.name).toBe("Wedding");
    // The marker carries no preset: it costs a few bytes in the QR code.
    expect(merged.eventTypes[0]).toEqual({ id: "wedding", deleted: true, updatedAt: T + 1 });
  });

  it("travels in the QR code and comes back the same, a usual place's radius included", () => {
    let list = saveEventType([], mine("custom-a", "Baptism"), T);
    list = saveEventType(list, { ...wedding(), description: "" }, T);
    list = dropEventType(list, "gone", T);
    const p = { ...emptyProfile(), eventTypes: list };
    const code = encodeProfile(p, T);
    expect(profileFitsQr(code)).toBe(true);
    expect(decodeProfile(code)).toEqual(p);
    expect(userEventTypes(decodeProfile(code)!)[0]?.places[0]?.radiusMeters).toBe(80);
  });

  it("leaves old removals out of the QR code", () => {
    const p = { ...emptyProfile(), eventTypes: dropEventType([], "custom-old", T) };
    expect(decodeProfile(encodeProfile(p, T + 40 * 24 * 3600_000))?.eventTypes).toEqual([]);
  });

  it("drops only a broken event type", () => {
    const good = saveEventType([], mine("custom-a", "Baptism"), T)[0]!;
    const broken = { id: "custom-b", preset: { id: "custom-b", name: "X", icon: "unicorn", color: "#000000" }, updatedAt: T };
    const parsed = parseProfile({ ...emptyProfile(), name: "Ana", eventTypes: [good, broken] });
    expect(parsed?.name).toBe("Ana");
    expect(parsed?.eventTypes.map((x) => x.id)).toEqual(["custom-a"]);
  });

  it("moves event types kept outside the profile in, without overriding a synced one", () => {
    const synced = { ...emptyProfile(), eventTypes: saveEventType([], mine("custom-a", "Synced"), T) };
    const adopted = adoptEventTypes(synced, [mine("custom-a", "Local"), mine("custom-b", "Only here")]);
    expect(userEventTypes(adopted).map((p) => p.name)).toEqual(["Synced", "Only here"]);
    expect(adoptEventTypes(adopted, [])).toBe(adopted);
  });
});
