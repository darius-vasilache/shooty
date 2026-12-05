import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { isLocale } from "@shooty/core";
import { isAbsolute } from "node:path";
import { emptyProfile, eventPresetSchema, fileNameTemplateProblem, isValidTemplate, KEEP_FILE_NAMES, parseProfile } from "@shooty/core";
import { PREVIEW_LIMITS_GB, type AppSettings, type AvatarOptions, type SessionDefaults } from "../shared/types.js";

export const DEFAULT_SESSION: SessionDefaults = {
  radiusMeters: 200,
  minDwellMs: 5 * 60_000,
  transit: "nearest-in-time",
  folderTemplate: "{seq} - {place}",
  fileNameTemplate: KEEP_FILE_NAMES,
  writeGps: true,
};

function sanitizeDefaults(d: Partial<SessionDefaults> | undefined): SessionDefaults {
  const v = { ...DEFAULT_SESSION, ...(d ?? {}) };
  const clamp = (n: unknown, min: number, max: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback);
  return {
    radiusMeters: clamp(v.radiusMeters, 50, 1000, DEFAULT_SESSION.radiusMeters),
    minDwellMs: clamp(v.minDwellMs, 60_000, 30 * 60_000, DEFAULT_SESSION.minDwellMs),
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
  eventTypes: [],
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
    profile: parseProfile(settings.profile) ?? emptyProfile(),
    onboarded: settings.onboarded === true,
    eventTypes: sanitizeEventTypes(settings.eventTypes),
    premiereXml: settings.premiereXml === true,
    addOnsOff: Array.isArray(settings.addOnsOff) ? (["resolve", "lightroom"] as const).filter((p) => settings.addOnsOff!.includes(p)) : [],
    addOnsAutoUpdate: settings.addOnsAutoUpdate !== false,
  };
}

/** The user's own event types: well-formed ones only, never marked built-in, one per id. */
function sanitizeEventTypes(list: unknown): AppSettings["eventTypes"] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: AppSettings["eventTypes"] = [];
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
