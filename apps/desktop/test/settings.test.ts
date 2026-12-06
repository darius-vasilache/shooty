import { builtInPresets, emptyProfile, saveEventType, SESSION_DEFAULTS, userEventTypes } from "@shooty/core";
import { describe, expect, it } from "vitest";
import { sanitize } from "../src/main/settings.js";

describe("saved event types", () => {
  it("moves an earlier version's list into the profile: well-formed ones, once per id, as the user's own", () => {
    const wedding = builtInPresets("en")[0]!;
    const mine = { ...wedding, id: "custom-1", name: "Baptism" };
    const out = sanitize({ eventTypes: [mine, { ...mine, name: "Again" }, { id: "Bad Id!", name: "" }, "nonsense"] as never });
    expect(userEventTypes(out.profile).map((e) => e.name)).toEqual(["Baptism"]);
    expect(userEventTypes(out.profile)[0]!.builtIn).toBe(false);
    expect(out.eventTypes).toBeUndefined();
  });

  it("keeps the profile's own version when the old list has the same id", () => {
    const wedding = builtInPresets("en")[0]!;
    const profile = { ...emptyProfile(), eventTypes: saveEventType([], { ...wedding, name: "Synced wedding" }, 5) };
    const out = sanitize({ profile, eventTypes: [{ ...wedding, name: "Old wedding" }] });
    expect(userEventTypes(out.profile).map((e) => e.name)).toEqual(["Synced wedding"]);
  });

  it("starts empty when settings have none", () => {
    expect(sanitize({}).profile.eventTypes).toEqual([]);
  });
});

describe("session defaults", () => {
  it("are the ones the phone uses", () => {
    expect(sanitize({}).defaults).toEqual(SESSION_DEFAULTS);
  });
});
