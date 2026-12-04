import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createMapStore } from "../src/main/maps.js";
import { createPlaceNamer } from "../src/main/place-names.js";

const citiesFile = join(__dirname, "..", "resources", "maps", "base.json");

describe("place names", () => {
  it("names a place by the nearest town on the world map when no region is downloaded", async () => {
    const namer = createPlaceNamer({ packs: async () => [], tile: async () => null, citiesFile });
    expect(await namer.names([{ lat: 44.4396, lon: 26.0963 }], 200, "ro")).toEqual(["București"]);
    expect(await namer.names([{ lat: 44.4396, lon: 26.0963 }], 200, "en")).toEqual(["Bucharest"]);
    // Nowhere near a town: no name, the place keeps "Place N".
    expect(await namer.names([{ lat: 45.2, lon: 29.4 }], 200, "ro")).toEqual([null]);
  });

  // Needs a Bucharest pack (downloaded once by hand into SHOOTY_TEST_PACKS); skipped otherwise.
  const packs = process.env.SHOOTY_TEST_PACKS;
  it.skipIf(!packs || !existsSync(join(packs ?? "", "bu.pmtiles")))("names a place after the venue it's at, from a downloaded region", async () => {
    const store = createMapStore(packs!);
    const namer = createPlaceNamer({ packs: () => store.list(), tile: (id, z, x, y) => store.tile(id, z, x, y), citiesFile });
    const [church] = await namer.names([{ lat: 44.4396, lon: 26.0963 }], 200, "ro");
    console.log("church area:", church);
    expect(church).toBeTruthy();
  });
});
