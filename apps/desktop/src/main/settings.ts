import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { isLocale } from "@shooty/core";
import { isAbsolute } from "node:path";
import { fileNameTemplateProblem, isValidTemplate, KEEP_FILE_NAMES } from "@shooty/core";
import { PREVIEW_LIMITS_GB, type AppSettings, type SessionDefaults } from "../shared/types.js";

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
};

/** Read before the app is ready, for what must be decided at startup (hardware acceleration). */
export function loadSettingsSync(path: string): AppSettings {
  try {
    return sanitize({ ...DEFAULTS, ...(JSON.parse(readFileSync(path, "utf8")) as Partial<AppSettings>) });
  } catch {
    return { ...DEFAULTS };
  }
}

export async function loadSettings(path: string): Promise<AppSettings> {
  try {
    const raw = JSON.parse(await readFile(path, "utf8")) as Partial<AppSettings>;
    return sanitize({ ...DEFAULTS, ...raw });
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
  };
}

export async function saveSettings(path: string, settings: AppSettings): Promise<void> {
  await writeFile(path, JSON.stringify(settings, null, 2), "utf8");
}
