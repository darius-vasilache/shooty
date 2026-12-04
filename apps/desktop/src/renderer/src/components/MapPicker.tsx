import { layers, namedFlavor } from "@protomaps/basemaps";
import type { LatLon } from "@shooty/core";
import { Map as MapLibre, Marker, setWorkerUrl, type LayerSpecification, type StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { MapPack } from "../../../shared/types";
import { useI18n } from "../i18n";

setWorkerUrl(workerUrl);

const flavor = { ...namedFlavor("black") };
const RED = "#FF453A";

/** The bundled world map (Natural Earth): land, borders and cities, always there. */
function baseLayers(locale: string): LayerSpecification[] {
  const name = locale === "ro" ? ["coalesce", ["get", "name_ro"], ["get", "name"]] : ["get", "name"];
  return [
    { id: "background", type: "background", paint: { "background-color": flavor.water } },
    { id: "base-land", type: "fill", source: "base-land", paint: { "fill-color": flavor.earth } },
    { id: "base-borders", type: "line", source: "base-borders", paint: { "line-color": flavor.boundaries, "line-width": 0.8, "line-dasharray": [3, 2] } },
    {
      id: "base-cities",
      type: "symbol",
      source: "base-cities",
      // Bigger cities first; small ones only once zoomed in.
      filter: ["<=", ["get", "rank"], ["+", 2, ["*", 1.2, ["zoom"]]]],
      maxzoom: 9,
      layout: {
        "text-field": name as never,
        "text-font": ["Noto Sans Regular"],
        "text-size": ["case", ["==", ["get", "capital"], 1], 13, 11],
        "symbol-sort-key": ["get", "rank"],
      },
      paint: { "text-color": flavor.city_label, "text-halo-color": flavor.city_label_halo, "text-halo-width": 1.2 },
    },
  ];
}

/** A downloaded region: Protomaps' own layers, drawn over the base map within its bounds. */
function packLayers(pack: MapPack, locale: string): LayerSpecification[] {
  return layers(`pack-${pack.id}`, flavor, { lang: locale })
    .filter((l) => l.type !== "background" && l.id !== "roads_oneway" && l.id !== "roads_shields")
    .map((l) => {
      const layer = { ...l, id: `${pack.id}-${l.id}` } as LayerSpecification & { layout?: Record<string, unknown> };
      // No sprite is bundled: drop icons, keep the labels.
      if (layer.layout && "icon-image" in layer.layout) {
        const { "icon-image": _icon, ...layout } = layer.layout;
        layer.layout = layout;
      }
      return layer;
    });
}

function styleFor(packs: readonly MapPack[], locale: string): StyleSpecification {
  return {
    version: 8,
    glyphs: "shooty-map://fonts/{fontstack}/{range}.pbf",
    sources: {
      "base-land": { type: "geojson", data: "shooty-map://base/land.json" },
      "base-borders": { type: "geojson", data: "shooty-map://base/borders.json" },
      "base-cities": { type: "geojson", data: "shooty-map://base/cities.json" },
      ...Object.fromEntries(
        packs.map((p) => [
          `pack-${p.id}`,
          {
            type: "vector",
            tiles: [`shooty-map://tiles/${p.id}/{z}/{x}/{y}.mvt`],
            maxzoom: p.detail === "roads" ? 12 : p.detail === "streets" ? 13 : 14,
            bounds: p.bbox,
            attribution: "© OpenStreetMap",
          },
        ]),
      ),
      radius: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    },
    layers: [
      ...baseLayers(locale),
      ...packs.flatMap((p) => packLayers(p, locale)),
      { id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": RED, "fill-opacity": 0.12 } },
      { id: "radius-line", type: "line", source: "radius", paint: { "line-color": RED, "line-width": 1.5 } },
    ],
  };
}

/** A circle of `meters` around a point, as a polygon. */
function circle({ lat, lon }: LatLon, meters: number) {
  const points: Array<[number, number]> = [];
  const dLat = meters / 111_320;
  const dLon = meters / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    points.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [points] } };
}

/**
 * Pick a place on the map: click (or drag the pin) to set it; the circle shows the radius
 * that will catch files. Works offline: the world map is built in, regions come from
 * Settings › Maps.
 */
export function MapPicker({ position, radiusMeters, onPick }: { position: LatLon | null; radiusMeters: number; onPick(position: LatLon): void }) {
  const { t, locale } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const pin = useRef<Marker | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [packs, setPacks] = useState<MapPack[] | null>(null);
  // Without WebGL2 (very old graphics drivers) there's no map; coordinates still work.
  const [failed, setFailed] = useState(false);
  const [locating, setLocating] = useState<"idle" | "busy" | "denied" | "unavailable">("idle");

  /** The default view: the downloaded region (Romania first), or Romania on the world map. */
  const home = (): [[number, number], [number, number]] => {
    const p = packs?.find((x) => x.id === "ro") ?? packs?.[0];
    const b = p?.bbox ?? [20.2, 43.6, 29.8, 48.3];
    return [
      [b[0], b[1]],
      [b[2], b[3]],
    ];
  };
  const recenter = () => {
    const instance = map.current;
    if (!instance) return;
    if (position) instance.flyTo({ center: [position.lon, position.lat], zoom: Math.max(instance.getZoom(), 15), essential: true });
    else instance.fitBounds(home(), { padding: 24, essential: true });
  };
  // Where you are, from the computer's location service; the pin goes there.
  const locate = () => {
    if (!navigator.geolocation) return setLocating("unavailable");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating("idle");
        const at = { lat: p.coords.latitude, lon: p.coords.longitude };
        pick.current(at);
        map.current?.flyTo({ center: [at.lon, at.lat], zoom: 15, essential: true });
      },
      (error) => setLocating(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };

  useEffect(() => {
    void window.shooty.mapPacks().then(setPacks);
  }, []);

  useEffect(() => {
    if (!box.current || !packs) return;
    const romania = packs.find((p) => p.id === "ro") ?? packs[0];
    let instance: MapLibre;
    try {
      instance = new MapLibre({
      container: box.current,
      style: styleFor(packs, locale),
      center: position ? [position.lon, position.lat] : romania ? [(romania.bbox[0] + romania.bbox[2]) / 2, (romania.bbox[1] + romania.bbox[3]) / 2] : [25, 45.9],
      zoom: position ? 14 : 5.3,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      maxZoom: 18,
      });
    } catch (error) {
      window.shooty.logError(`map: ${error instanceof Error ? error.message : String(error)}`);
      setFailed(true);
      return;
    }
    instance.touchZoomRotate.disableRotation();
    instance.on("click", (e) => pick.current({ lat: e.lngLat.lat, lon: e.lngLat.lng }));
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
      pin.current = null;
    };
    // The map is made once per set of packs; the pin and circle follow below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packs, locale]);

  // Pin and radius follow the chosen position.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const draw = () => {
      const source = instance.getSource("radius") as { setData(data: unknown): void } | undefined;
      source?.setData({ type: "FeatureCollection", features: position ? [circle(position, radiusMeters)] : [] });
    };
    if (instance.isStyleLoaded()) draw();
    else instance.once("load", draw);
    if (!position) {
      pin.current?.remove();
      pin.current = null;
      return;
    }
    if (!pin.current) {
      const el = document.createElement("div");
      el.className = "map-pin";
      el.append(document.createElement("span"));
      pin.current = new Marker({ element: el, draggable: true, anchor: "bottom" }).setLngLat([position.lon, position.lat]).addTo(instance);
      pin.current.on("dragend", () => {
        const at = pin.current!.getLngLat();
        pick.current({ lat: at.lat, lon: at.lng });
      });
    } else pin.current.setLngLat([position.lon, position.lat]);
    // Coordinates typed or pasted somewhere off screen: bring them into view.
    if (!instance.getBounds().contains([position.lon, position.lat])) instance.easeTo({ center: [position.lon, position.lat], zoom: Math.max(instance.getZoom(), 13) });
  }, [position, radiusMeters, packs]);

  return (
    <div className="map-picker">
      {failed ? (
        <p className="meta map-hint">{t("map.unavailable")}</p>
      ) : (
        <div className="map-frame">
          <div className="map-canvas" ref={box} role="application" aria-label={t("map.label")} />
          <div className="map-tools">
            <button type="button" className="map-tool" onClick={recenter}>
              {t("map.recenter")}
            </button>
            <button type="button" className="map-tool" onClick={locate} disabled={locating === "busy"}>
              {locating === "busy" ? t("map.locating") : t("map.myLocation")}
            </button>
          </div>
        </div>
      )}
      {(locating === "denied" || locating === "unavailable") && (
        <p className="meta map-hint bad" role="alert">
          {t(locating === "denied" ? "map.locationDenied" : "map.locationUnavailable")}
        </p>
      )}
      {!failed && packs && packs.length === 0 && <p className="meta map-hint">{t("map.noRegions")}</p>}
    </div>
  );
}
