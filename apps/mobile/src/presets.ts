import { builtInPresets, renderPathTemplate, type EventPreset, type Locale, type MessageKey, type TranslateParams } from "@shooty/core";

type T = (key: MessageKey, params?: TranslateParams) => string;

/** Shooty's event types with this phone's changes on top (same id), then the user's own. */
export function allPresets(locale: Locale, mine: readonly EventPreset[]): EventPreset[] {
  const changed = new Map(mine.map((p) => [p.id, p]));
  const built = builtInPresets(locale).map((p) => (changed.has(p.id) ? { ...changed.get(p.id)!, builtIn: true } : p));
  const builtIds = new Set(built.map((p) => p.id));
  return [...built, ...mine.filter((p) => !builtIds.has(p.id))];
}

/** Defaults the session uses when an event type doesn't say (as the desktop's). */
export const DEFAULTS = { radiusMeters: 200, minDwellMs: 5 * 60_000, transit: "nearest-in-time" as const, template: "{seq} - {place}", writeGps: true };

/**
 * What an event type actually does, in plain words, from its settings: the usual places, how big a
 * place is, when a stop counts, what happens between places, the folders, GPS.
 */
export function explain(p: EventPreset, t: T): string[] {
  const radius = p.settings.radiusMeters ?? DEFAULTS.radiusMeters;
  const dwell = Math.round((p.settings.minDwellMs ?? DEFAULTS.minDwellMs) / 60_000);
  const shots = p.settings.minShotsForPlace;
  const template = p.output.template ?? DEFAULTS.template;
  const example = renderPathTemplate(template, { seq: 2, place: p.places[1]?.name ?? p.places[0]?.name ?? t("phone.preset.examplePlace"), date: "2026-06-14", operator: "Ana", camera: "R7", event: p.name }).join(" / ");
  return [
    p.places.length ? t("phone.preset.places", { list: p.places.map((x) => x.name).join(", ") }) : t("phone.preset.noPlaces"),
    t("phone.preset.radius", { m: radius }),
    shots ? t("phone.preset.dwellShots", { min: dwell, n: shots }) : t("phone.preset.dwell", { min: dwell }),
    (p.settings.transit ?? DEFAULTS.transit) === "unknown" ? t("phone.preset.transitCheck") : t("phone.preset.transitNearest"),
    t("phone.preset.folders", { example }),
    (p.output.writeGps ?? DEFAULTS.writeGps) ? t("phone.preset.gpsOn") : t("phone.preset.gpsOff"),
  ];
}

export const TEMPLATES = ["{seq} - {place}", "{date}/{seq} - {place}", "{seq} - {place}/{operator}", "{date}/{seq} - {place}/{operator}"] as const;
