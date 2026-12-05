import { builtInPresets } from "@shooty/core";
import { describe, expect, it } from "vitest";
import { sanitize } from "../src/main/settings.js";

describe("saved event types", () => {
  it("keeps well-formed ones as the user's own, once per id, and drops the rest", () => {
    const wedding = builtInPresets("en")[0]!;
    const mine = { ...wedding, id: "custom-1", name: "Baptism" };
    const out = sanitize({ eventTypes: [mine, { ...mine, name: "Again" }, { id: "Bad Id!", name: "" }, "nonsense"] as never });
    expect(out.eventTypes.map((e) => e.name)).toEqual(["Baptism"]);
    expect(out.eventTypes[0]!.builtIn).toBe(false);
  });

  it("starts empty when settings have none", () => {
    expect(sanitize({}).eventTypes).toEqual([]);
  });
});
