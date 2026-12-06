import { renderPathTemplate, SESSION_DEFAULTS, type EventPreset, type MessageKey, type TranslateParams } from "@shooty/core";

type T = (key: MessageKey, params?: TranslateParams) => string;

/** The example folder an event type's template makes: the second usual place, else a sample one. */
export function exampleFolders(template: string, p: EventPreset, t: T): string {
  const place = p.places[1]?.name ?? p.places[0]?.name ?? t("phone.preset.examplePlace");
  return renderPathTemplate(template, { seq: 2, place, date: "2026-06-14", operator: "Ana", camera: "R7", event: p.name }).join(" / ");
}

/**
 * What an event type actually does, in plain words, from its settings: the usual places, how big a
 * place is, when a stop counts, what happens between places, the folders, GPS.
 */
export function explain(p: EventPreset, t: T): string[] {
  const radius = p.settings.radiusMeters ?? SESSION_DEFAULTS.radiusMeters;
  const dwell = Math.round((p.settings.minDwellMs ?? SESSION_DEFAULTS.minDwellMs) / 60_000);
  const shots = p.settings.minShotsForPlace;
  const example = exampleFolders(p.output.template ?? SESSION_DEFAULTS.folderTemplate, p, t);
  return [
    p.places.length ? t("phone.preset.places", { list: p.places.map((x) => x.name).join(", ") }) : t("phone.preset.noPlaces"),
    t("phone.preset.radius", { m: radius }),
    shots ? t("phone.preset.dwellShots", { min: dwell, n: shots }) : t("phone.preset.dwell", { min: dwell }),
    (p.settings.transit ?? SESSION_DEFAULTS.transit) === "unknown" ? t("phone.preset.transitCheck") : t("phone.preset.transitNearest"),
    t("phone.preset.folders", { example }),
    (p.output.writeGps ?? SESSION_DEFAULTS.writeGps) ? t("phone.preset.gpsOn") : t("phone.preset.gpsOff"),
  ];
}

/** Quick choices above the free template field: the layouts most people want. */
export const TEMPLATES = ["{seq} - {place}", "{date}/{seq} - {place}", "{seq} - {place}/{operator}", "{date}/{seq} - {place}/{operator}"] as const;
