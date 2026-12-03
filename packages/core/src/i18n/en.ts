import type { Catalog } from "./types.js";

/** English: the source catalog. Every other language must have exactly these keys. */
export const en = {
  "app.tagline": "Shoot anywhere. Come home to footage that's already sorted by place.",
  "app.madeIn": "Made in Romania 🇷🇴",

  "settings.language": "Language",
  "settings.language.system": "System default",

  "group.unknown": "Unknown location",
  "group.fallback": "Place {seq}",

  "count.files": { one: "{count} file", other: "{count} files" },
  "count.photos": { one: "{count} photo", other: "{count} photos" },
  "count.videos": { one: "{count} clip", other: "{count} clips" },
  "count.places": { one: "{count} place", other: "{count} places" },

  "reason.manual": "You picked this location on your phone",
  "reason.place": "Inside a place you set up",
  "reason.stay": "Where you stopped for a while",
  "reason.shots": "Shot together with other frames nearby",
  "reason.transit": "Shot on the way; grouped with the nearest shot in time",
  "reason.no-gps": "No location was recorded at that time",
  "reason.unmatched": "Shot between places",

  "warning.clock-not-synced": {
    one: "1 file from “{clock}” uses the camera clock as set, because this camera was never synced.",
    other: "{count} files from “{clock}” use the camera clock as set, because this camera was never synced.",
  },
  "warning.operator-without-report": "There is no phone report for “{operator}”.",
  "warning.unknown-operator": {
    one: "1 file belongs to “{operator}”, who isn't part of this session.",
    other: "{count} files belong to “{operator}”, who isn't part of this session.",
  },

  "telemetry.title": "Help improve Shooty?",
  "telemetry.body":
    "Send anonymous usage statistics: only ranges like “100–499 files”, never locations, names or files. You can turn this off at any time.",
  "telemetry.accept": "Send anonymous statistics",
  "telemetry.decline": "No thanks",
  "telemetry.details": "See exactly what is sent",
} as const satisfies Catalog;
