import { readFile } from "node:fs/promises";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import type { LatLon } from "@shooty/core";
import type { MapPack } from "../shared/types.js";

/**
 * Names for places, offline: "Biserica Sf. Nicolae" instead of "Place 3".
 * - With a downloaded region: the nearest named point of interest around the place (a church,
 *   restaurant, park, hotel…), else the neighbourhood or town it's in, from the region's tiles.
 * - Without one: the nearest town on the bundled world map, if it's close.
 */

/** Points that name a spot, not a venue. */
const NOT_A_VENUE = new Set(["bus_stop", "atm", "parking", "toilets", "bench", "waste_basket", "post_box", "vending_machine", "bicycle_parking", "charging_station", "building", "pedestrian", "water", "drinking_water", "recycling", "telephone", "fuel"]);

interface Named {
  name: string;
  at: LatLon;
  kind: string;
  minZoom: number;
}

const DETAIL_ZOOM = { roads: 12, streets: 13, buildings: 14 } as const;

/** Metres between two points (equirectangular: plenty at these distances). */
function distance(a: LatLon, b: LatLon): number {
  const x = ((b.lon - a.lon) * Math.PI) / 180 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const y = ((b.lat - a.lat) * Math.PI) / 180;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

function tileOf({ lat, lon }: LatLon, z: number) {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return { x: Math.floor(((lon + 180) / 360) * n), y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n) };
}

/** A tile pixel back to lon/lat. */
function toLatLon(z: number, x: number, y: number, px: number, py: number, extent: number): LatLon {
  const n = 2 ** z;
  const lon = ((x + px / extent) / n) * 360 - 180;
  const merc = Math.PI * (1 - (2 * (y + py / extent)) / n);
  return { lat: (Math.atan(Math.sinh(merc)) * 180) / Math.PI, lon };
}

const nameIn = (props: Record<string, unknown>, locale: string): string | undefined => {
  const local = props[`name:${locale}`];
  const name = typeof local === "string" && local.trim() ? local : props.name;
  return typeof name === "string" && name.trim() ? name.trim() : undefined;
};

export function createPlaceNamer(deps: {
  packs(): Promise<MapPack[]>;
  tile(id: string, z: number, x: number, y: number): Promise<Uint8Array | null>;
  /** The bundled world map's cities (GeoJSON). */
  citiesFile: string;
}) {
  let cities: Promise<Array<{ name: string; nameRo?: string; at: LatLon; rank: number }>> | null = null;
  const loadCities = () =>
    (cities ??= readFile(deps.citiesFile, "utf8").then((text) => {
      const base = JSON.parse(text) as { cities: { features: Array<{ properties: { name: string; name_ro?: string; rank: number }; geometry: { coordinates: [number, number] } }> } };
      return base.cities.features.map((f) => ({ name: f.properties.name, nameRo: f.properties.name_ro, at: { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }, rank: f.properties.rank }));
    }));

  /** Named points and areas in the tiles around a spot. */
  const around = async (pack: MapPack, at: LatLon, locale: string) => {
    const z = DETAIL_ZOOM[pack.detail] ?? 14;
    const centre = tileOf(at, z);
    const venues: Named[] = [];
    const areas: Named[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bytes = await deps.tile(pack.id, z, centre.x + dx, centre.y + dy).catch(() => null);
        if (!bytes?.length) continue;
        const tile = new VectorTile(new Pbf(bytes));
        for (const [layerName, into] of [
          ["pois", venues],
          ["places", areas],
        ] as const) {
          const layer = tile.layers[layerName];
          if (!layer) continue;
          for (let i = 0; i < layer.length; i++) {
            const f = layer.feature(i);
            const props = f.properties as Record<string, unknown>;
            const name = nameIn(props, locale);
            const kind = String(props.kind ?? "");
            if (!name || (layerName === "pois" && NOT_A_VENUE.has(kind))) continue;
            const point = f.loadGeometry()[0]?.[0];
            if (!point) continue;
            into.push({ name, kind, minZoom: Number(props.min_zoom ?? 15), at: toLatLon(z, centre.x + dx, centre.y + dy, point.x, point.y, layer.extent) });
          }
        }
      }
    }
    return { venues, areas };
  };

  return {
    /** A name for each spot, or null; `radius` is how far a venue may be to name the place. */
    async names(spots: readonly LatLon[], radiusMeters: number, locale: string): Promise<Array<string | null>> {
      const packs = await deps.packs();
      const out: Array<string | null> = [];
      for (const at of spots) {
        const pack = packs.find((p) => at.lon >= p.bbox[0] && at.lon <= p.bbox[2] && at.lat >= p.bbox[1] && at.lat <= p.bbox[3]);
        let name: string | null = null;
        if (pack) {
          const { venues, areas } = await around(pack, at, locale);
          // The nearest venue within reach; well-known ones (shown at lower zooms) count as closer.
          const reach = Math.min(Math.max(radiusMeters, 60), 400);
          const venue = venues
            .map((v) => ({ v, score: distance(at, v.at) * (v.minZoom <= 15 ? 0.7 : 1) }))
            .filter(({ v }) => distance(at, v.at) <= reach)
            .sort((a, b) => a.score - b.score)[0]?.v;
          const order = ["neighbourhood", "macrohood", "locality"];
          const area = areas
            .filter((a) => order.includes(a.kind) && distance(at, a.at) <= (a.kind === "locality" ? 8000 : 1500))
            .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || distance(at, a.at) - distance(at, b.at))[0];
          name = venue?.name ?? area?.name ?? null;
        }
        if (!name) {
          const city = (await loadCities())
            .map((c) => ({ c, d: distance(at, c.at) }))
            .filter(({ d }) => d <= 12_000)
            .sort((a, b) => a.d - b.d)[0]?.c;
          if (city) name = locale === "ro" && city.nameRo ? city.nameRo : city.name;
        }
        out.push(name);
      }
      return out;
    },
  };
}
