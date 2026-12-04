// Builds the small world map bundled with the app (resources/maps), so places can be picked
// on a map with no download at all. Run again only to refresh it:
//
//   node scripts/build-basemap.mjs
//
// Sources:
// - Natural Earth 1:50m land, country borders and populated places (public domain).
// - Noto Sans glyphs as MapLibre PBF ranges, from protomaps/basemaps-assets (SIL OFL 1.1).
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "resources", "maps");
const NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson";
const FONTS = "https://raw.githubusercontent.com/protomaps/basemaps-assets/main/fonts";
// Latin, Latin Extended (ă â î ș ț), Greek and Cyrillic: enough for Europe.
const RANGES = ["0-255", "256-511", "512-767", "768-1023", "1024-1279"];
const FACES = ["Noto Sans Regular", "Noto Sans Medium", "Noto Sans Italic"];

async function get(url, as = "json") {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return as === "json" ? response.json() : new Uint8Array(await response.arrayBuffer());
}

/** ~100 m precision is plenty for a world map, and halves the file. */
const round = (coords) => (typeof coords[0] === "number" ? coords.map((n) => Math.round(n * 1000) / 1000) : coords.map(round));

function slim(collection, props = () => ({})) {
  return {
    type: "FeatureCollection",
    features: collection.features.map((f) => ({ type: "Feature", properties: props(f.properties), geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) } })),
  };
}

const land = slim(await get(`${NE}/ne_50m_land.geojson`));
const borders = slim(await get(`${NE}/ne_50m_admin_0_boundary_lines_land.geojson`));
const places = await get(`${NE}/ne_50m_populated_places_simple.geojson`);
// Natural Earth has no Romanian names; its own names already carry diacritics for Romanian
// towns ("Galați"), so only the exonyms Romanians say differently need a word here.
const RO = {
  Bucharest: "București", Chisinau: "Chișinău", Vienna: "Viena", Rome: "Roma", Athens: "Atena", Warsaw: "Varșovia",
  Prague: "Praga", Moscow: "Moscova", Belgrade: "Belgrad", Kyiv: "Kiev", Kiev: "Kiev", London: "Londra", Brussels: "Bruxelles",
  Lisbon: "Lisabona", Copenhagen: "Copenhaga", Venice: "Veneția", Milan: "Milano", Naples: "Napoli", Florence: "Florența",
  Munich: "München", Cologne: "Köln", Geneva: "Geneva", Thessaloniki: "Salonic", Odessa: "Odesa", Edinburgh: "Edinburgh",
  "The Hague": "Haga", Hamburg: "Hamburg", Turin: "Torino", Genoa: "Genova", Seville: "Sevilla", Saragossa: "Zaragoza",
  Nicosia: "Nicosia", Valletta: "La Valletta", Bratislava: "Bratislava", Ljubljana: "Ljubljana", Zagreb: "Zagreb",
  Skopje: "Skopje", Tirana: "Tirana", Podgorica: "Podgorica", Sarajevo: "Sarajevo", Vilnius: "Vilnius", Riga: "Riga",
  Tallinn: "Tallinn", Helsinki: "Helsinki", Stockholm: "Stockholm", Oslo: "Oslo", Reykjavik: "Reykjavík", Dublin: "Dublin",
  Minsk: "Minsk", Istanbul: "Istanbul", Ankara: "Ankara", Lviv: "Liov", Cernauti: "Cernăuți", Chernivtsi: "Cernăuți",
};
const cities = slim(places, (p) => ({
  name: p.name,
  name_ro: RO[p.name] ?? undefined,
  rank: p.scalerank,
  capital: p.adm0cap === 1 ? 1 : 0,
}));

await mkdir(out, { recursive: true });
await writeFile(join(out, "base.json"), JSON.stringify({ land, borders, cities }));

for (const face of FACES) {
  await mkdir(join(out, "fonts", face), { recursive: true });
  for (const range of RANGES) {
    const pbf = await get(`${FONTS}/${encodeURIComponent(face)}/${range}.pbf`, "bytes");
    await writeFile(join(out, "fonts", face, `${range}.pbf`), pbf);
  }
}
console.log(`base map written to ${out}`);
