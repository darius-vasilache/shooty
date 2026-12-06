import { z } from "zod";
import { createTranslator, type Locale, type MessageKey } from "./i18n/index.js";
import { isValidTemplate, KEEP_FILE_NAMES } from "./paths.js";
import { REPORT_FORMAT, REPORT_VERSION, sessionIdSchema, settingsSchema, type ReportInput } from "./report.js";

/**
 * Event types: saved setups the user picks before pressing Start, e.g.
 * "Wedding" with its usual places, grouping settings and folder layout.
 * Shooty ships a few; users create their own and share them as
 * `.shooty-preset` files (offline, like reports).
 */

/** Icon ids; each app maps them to its own icon set (SF Symbols, SVG…). */
export const PRESET_ICONS = [
  "rings",
  "music",
  "camera",
  "briefcase",
  "plane",
  "heart",
  "star",
  "mic",
  "home",
  "mountain",
  "party",
  "baby",
  "car",
  "sport",
] as const;
export type PresetIcon = (typeof PRESET_ICONS)[number];

const label = z.string().trim().min(1).max(200);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const outputSchema = z.object({
  template: z.string().max(200).refine(isValidTemplate, "unknown template token"),
  mode: z.enum(["folders", "bins", "both"]),
  writeGps: z.boolean(),
});
export type OutputSettings = z.infer<typeof outputSchema>;

/** A place the event usually has. Without coordinates it's a quick-pick button for "Set current location". */
export const presetPlaceSchema = z
  .object({
    name: label,
    lat: z.number().min(-90).max(90).optional(),
    lon: z.number().min(-180).max(180).optional(),
    radiusMeters: z.number().positive().max(50_000).optional(),
  })
  .refine((p) => (p.lat === undefined) === (p.lon === undefined), { message: "lat and lon must be given together" });

export const eventPresetSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  name: label,
  description: z.string().max(500).default(""),
  icon: z.enum(PRESET_ICONS),
  color: hexColor,
  places: z.array(presetPlaceSchema).max(50).default([]),
  settings: settingsSchema.partial().default({}),
  output: outputSchema.partial().default({}),
  /** Shipped with Shooty. Editing one keeps its id (an own version in the profile); Put back restores it. */
  builtIn: z.boolean().default(false),
});
export type EventPreset = z.infer<typeof eventPresetSchema>;
export type EventPresetInput = z.input<typeof eventPresetSchema>;

export const PRESET_FORMAT = "shooty-preset";

export const presetFileSchema = z.object({
  format: z.literal(PRESET_FORMAT),
  version: z.literal(1),
  preset: eventPresetSchema,
});

/** Contents of a `.shooty-preset` file. Built-in flags are dropped: a shared preset is always the user's own. */
export function serializePreset(preset: EventPreset): string {
  return JSON.stringify({ format: PRESET_FORMAT, version: 1, preset: { ...preset, builtIn: false } }, null, 2);
}

export function parsePresetFile(text: string): EventPreset {
  const preset = presetFileSchema.parse(JSON.parse(text)).preset;
  return { ...preset, builtIn: false };
}

/**
 * A preset from text someone pasted or saved: a `.shooty-preset` file, or the phone's Share text,
 * which share sheets and chat apps sometimes wrap with a title or extra lines. Only the JSON object
 * inside matters. Throws when there is none or it isn't an event type.
 */
export function parsePresetText(text: string): EventPreset {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No Shooty event type in this text");
  return parsePresetFile(text.slice(start, end + 1));
}

/**
 * What a session uses when its event type doesn't say. One copy for the phone and the computer,
 * so an event type explained on the phone groups the same way on the computer.
 */
export const SESSION_DEFAULTS = {
  radiusMeters: 200,
  minDwellMs: 5 * 60_000,
  transit: "nearest-in-time" as "nearest-in-time" | "unknown",
  folderTemplate: "{seq} - {place}",
  fileNameTemplate: KEEP_FILE_NAMES,
  writeGps: true,
};
export type SessionDefaultValues = typeof SESSION_DEFAULTS;

/** The range and step of an event type's "same place within" radius, the same in both editors. */
export const PRESET_RADIUS = { min: 50, max: 1000, step: 25 } as const;
/** How long a stop must last to count as a place, in minutes, the same in both editors. */
export const PRESET_DWELL_MINUTES = { min: 1, max: 30, step: 1 } as const;

/**
 * Every event type to choose from: Shooty's own, each replaced by the user's change when there is
 * one (same id, still marked built-in so it can be put back), then the user's own.
 */
export function allEventTypes(locale: Locale, mine: readonly EventPreset[]): EventPreset[] {
  const changed = new Map(mine.map((p) => [p.id, p]));
  const built = builtInPresets(locale).map((p) => {
    const own = changed.get(p.id);
    return own ? { ...own, builtIn: true } : p;
  });
  const builtIds = new Set(built.map((p) => p.id));
  return [...built, ...mine.filter((p) => !builtIds.has(p.id))];
}

/** Whether an id is one of Shooty's own event types (a change to it can be put back). */
export const isBuiltInId = (id: string): boolean => BUILT_INS.some((b) => b.id === id);

interface BuiltIn {
  id: string;
  icon: PresetIcon;
  color: string;
  places: MessageKey[];
  settings: EventPreset["settings"];
  output: EventPreset["output"];
}

const MIN = 60_000;

const BUILT_INS: BuiltIn[] = [
  {
    id: "wedding",
    icon: "rings",
    color: "#F472B6",
    places: [
      "preset.wedding.place.bride",
      "preset.wedding.place.groom",
      "preset.wedding.place.ceremony",
      "preset.wedding.place.session",
      "preset.wedding.place.reception",
    ],
    settings: { radiusMeters: 200, minDwellMs: 5 * MIN, transit: "nearest-in-time" },
    output: { template: "{seq} - {place}", mode: "both", writeGps: true },
  },
  {
    id: "festival",
    icon: "music",
    color: "#A78BFA",
    places: [
      "preset.festival.place.main",
      "preset.festival.place.second",
      "preset.festival.place.backstage",
      "preset.festival.place.camping",
    ],
    settings: { radiusMeters: 120, minDwellMs: 3 * MIN, minShotsForPlace: 5 },
    output: { template: "{date}/{seq} - {place}", mode: "both", writeGps: true },
  },
  {
    id: "session",
    icon: "camera",
    color: "#FBBF24",
    places: [],
    settings: { radiusMeters: 150, minDwellMs: 3 * MIN },
    output: { template: "{seq} - {place}", mode: "folders", writeGps: true },
  },
  {
    id: "corporate",
    icon: "briefcase",
    color: "#60A5FA",
    places: ["preset.corporate.place.registration", "preset.corporate.place.hall", "preset.corporate.place.networking"],
    settings: { radiusMeters: 100, minDwellMs: 5 * MIN },
    output: { template: "{seq} - {place}", mode: "both", writeGps: false },
  },
  {
    id: "travel",
    icon: "plane",
    color: "#34D399",
    places: [],
    settings: { radiusMeters: 500, minDwellMs: 10 * MIN },
    output: { template: "{date}/{seq} - {place}", mode: "folders", writeGps: true },
  },
];

/** The presets Shooty ships with, in the given language. */
export function builtInPresets(locale: Locale): EventPreset[] {
  const { t } = createTranslator(locale);
  return BUILT_INS.map((b) =>
    eventPresetSchema.parse({
      id: b.id,
      name: t(`preset.${b.id}.name` as MessageKey),
      description: t(`preset.${b.id}.description` as MessageKey),
      icon: b.icon,
      color: b.color,
      places: b.places.map((key) => ({ name: t(key) })),
      settings: b.settings,
      output: b.output,
      builtIn: true,
    }),
  );
}

export interface StartSessionOptions {
  sessionId: string;
  /** Phone time, epoch ms. */
  now: number;
  utcOffsetMinutes: number;
  appVersion: string;
  platform: "ios" | "android";
  operatorName?: string;
}

/** The report a phone starts writing when the user picks a preset and presses Start. */
export function startSession(preset: EventPreset, options: StartSessionOptions): ReportInput {
  sessionIdSchema.parse(options.sessionId);
  return {
    format: REPORT_FORMAT,
    version: REPORT_VERSION,
    sessionId: options.sessionId,
    createdAt: options.now,
    utcOffsetMinutes: options.utcOffsetMinutes,
    app: { name: "shooty", version: options.appVersion, platform: options.platform },
    ...(options.operatorName ? { operator: { name: options.operatorName } } : {}),
    event: {
      presetId: preset.id,
      name: preset.name,
      icon: preset.icon,
      color: preset.color,
      output: preset.output,
    },
    settings: preset.settings,
    places: preset.places.map((p, i) => ({
      id: `place-${i + 1}`,
      name: p.name,
      origin: "predefined" as const,
      ...(p.lat !== undefined && p.lon !== undefined ? { lat: p.lat, lon: p.lon } : {}),
      ...(p.radiusMeters !== undefined ? { radiusMeters: p.radiusMeters } : {}),
    })),
  };
}
