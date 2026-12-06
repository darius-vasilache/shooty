import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { isLocale } from "@shooty/core";
import { isAbsolute } from "node:path";
import {
  adoptEventTypes,
  emptyProfile,
  eventPresetSchema,
  fileNameTemplateProblem,
  isValidTemplate,
  KEEP_FILE_NAMES,
  parseProfile,
  PRESET_DWELL_MINUTES,
  PRESET_RADIUS,
  SESSION_DEFAULTS,
  type EventPreset,
} from "@shooty/core";
import { PREVIEW_LIMITS_GB, type AppSettings, type AvatarOptions, type SessionDefaults } from "../shared/types.js";

/** The phone uses the same defaults (core), so an event type groups alike on both. */
export const DEFAULT_SESSION: SessionDefaults = { ...SESSION_DEFAULTS };

function sanitizeDefaults(d: Partial<SessionDefaults> | undefined): SessionDefaults {
  const v = { ...DEFAULT_SESSION, ...(d ?? {}) };
  const clamp = (n: unknown, min: number, max: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback);
  const minute = 60_000;
  return {
    radiusMeters: clamp(v.radiusMeters, PRESET_RADIUS.min, PRESET_RADIUS.max, DEFAULT_SESSION.radiusMeters),
    minDwellMs: clamp(v.minDwellMs, PRESET_DWELL_MINUTES.min * minute, PRESET_DWELL_MINUTES.max * minute, DEFAULT_SESSION.minDwellMs),
    transit: v.transit === "unknown" ? "unknown" : "nearest-in-time",
    folderTemplate: typeof v.folderTemplate === "string" && v.folderTemplate.length <= 200 && isValidTemplate(v.folderTemplate) ? v.folderTemplate : DEFAULT_SESSION.folderTemplate,
    fileNameTemplate:
      typeof v.fileNameTemplate === "string" && v.fileNameTemplate.length <= 200 && fileNameTemplateProblem(v.fileNameTemplate) === null ? v.fileNameTemplate : KEEP_FILE_NAMES,
    writeGps: v.writeGps !== false,
  };
}

const DEFAULTS: AppSettings = {
  locale: "system",
  motion: "full",
  previewFolder: "",
  previewLimitGb: 5,
  previewCleanAfterMove: false,
  hardwareAcceleration: true,
  checkForUpdates: true,
  defaults: DEFAULT_SESSION,
  folders: {},
  avatar: { skin: 1, hair: "short", hairColor: 1, top: 0, pants: 0, camera: "dslr", accessory: "none" },
  profile: emptyProfile(),
  onboarded: false,
  premiereXml: false,
  addOnsOff: [],
  addOnsAutoUpdate: true,
};

/** Keeps only a well-formed character (indices within the palettes' sizes). */
function sanitizeAvatar(a: Partial<AvatarOptions> | undefined): AvatarOptions {
  const fallback = DEFAULTS.avatar;
  const n = (v: unknown, max: number, d: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < max ? (v as number) : d);
  const one = <T extends string>(v: unknown, list: readonly T[], d: T) => (list.includes(v as T) ? (v as T) : d);
  return {
    skin: n(a?.skin, 5, fallback.skin),
    hair: one(a?.hair, ["short", "long", "bun", "curly", "buzz"] as const, fallback.hair),
    hairColor: n(a?.hairColor, 7, fallback.hairColor),
    top: n(a?.top, 8, fallback.top),
    pants: n(a?.pants, 4, fallback.pants),
    camera: one(a?.camera, ["dslr", "cinema", "phone"] as const, fallback.camera),
    accessory: one(a?.accessory, ["none", "cap", "beanie", "glasses", "headphones"] as const, fallback.accessory),
  };
}

/** Read before the app is ready, for what must be decided at startup (hardware acceleration). */
/**
 * Settings saved by a version from before the first-start setup belong to someone already
 * using the app: they aren't asked to set up again (it's in Settings when they want it).
 */
const existing = (raw: Partial<AppSettings>): Partial<AppSettings> => ("onboarded" in raw ? raw : { ...raw, onboarded: true });

export function loadSettingsSync(path: string): AppSettings {
  try {
    return sanitize({ ...DEFAULTS, ...existing(JSON.parse(readFileSync(path, "utf8")) as Partial<AppSettings>) });
  } catch {
    return { ...DEFAULTS };
  }
}

export async function loadSettings(path: string): Promise<AppSettings> {
  try {
    const raw = JSON.parse(await readFile(path, "utf8")) as Partial<AppSettings>;
    return sanitize({ ...DEFAULTS, ...existing(raw) });
  } catch {
    return { ...DEFAULTS };
  }
}

export function sanitize(settings: Partial<AppSettings>): AppSettings {
  const locale = settings.locale === "system" || (settings.locale && isLocale(settings.locale)) ? settings.locale : "system";
  const motion = settings.motion === "reduced" ? "reduced" : "full";
  const previewFolder = typeof settings.previewFolder === "string" && isAbsolute(settings.previewFolder) ? settings.previewFolder : "";
  const previewLimitGb =
    settings.previewLimitGb === null ? null : (PREVIEW_LIMITS_GB as readonly number[]).includes(Number(settings.previewLimitGb)) ? Number(settings.previewLimitGb) : 5;
  const previewCleanAfterMove = settings.previewCleanAfterMove === true;
  const hardwareAcceleration = settings.hardwareAcceleration !== false;
  const checkForUpdates = settings.checkForUpdates !== false;
  const folders: AppSettings["folders"] = {};
  for (const name of ["projects", "previews", "maps", "index", "logs"] as const) {
    const path = settings.folders?.[name];
    if (typeof path === "string" && isAbsolute(path)) folders[name] = path;
  }
  // Earlier versions kept only the previews' folder, under its own key.
  if (!folders.previews && previewFolder) folders.previews = previewFolder;
  return {
    locale,
    motion,
    previewFolder: "",
    previewLimitGb,
    previewCleanAfterMove,
    hardwareAcceleration,
    checkForUpdates,
    defaults: sanitizeDefaults(settings.defaults),
    folders,
    avatar: sanitizeAvatar(settings.avatar),
    profile: adoptEventTypes(parseProfile(settings.profile) ?? emptyProfile(), oldEventTypes(settings.eventTypes)),
    onboarded: settings.onboarded === true,
    premiereXml: settings.premiereXml === true,
    addOnsOff: Array.isArray(settings.addOnsOff) ? (["resolve", "lightroom"] as const).filter((p) => settings.addOnsOff!.includes(p)) : [],
    addOnsAutoUpdate: settings.addOnsAutoUpdate !== false,
  };
}

/**
 * Event types an earlier version kept in settings, to move into the profile: well-formed ones
 * only, never marked built-in, one per id.
 */
function oldEventTypes(list: unknown): EventPreset[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: EventPreset[] = [];
  for (const item of list.slice(0, 100)) {
    const parsed = eventPresetSchema.safeParse(item);
    if (!parsed.success || seen.has(parsed.data.id)) continue;
    seen.add(parsed.data.id);
    out.push({ ...parsed.data, builtIn: false });
  }
  return out;
}

export async function saveSettings(path: string, settings: AppSettings): Promise<void> {
  await writeFile(path, JSON.stringify(settings, null, 2), "utf8");
}
