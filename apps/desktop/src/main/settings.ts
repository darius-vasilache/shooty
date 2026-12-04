import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { isLocale } from "@shooty/core";
import { isAbsolute } from "node:path";
import { PREVIEW_LIMITS_GB, type AppSettings } from "../shared/types.js";

const DEFAULTS: AppSettings = {
  locale: "system",
  motion: "full",
  previewFolder: "",
  previewLimitGb: 5,
  previewCleanAfterMove: false,
  hardwareAcceleration: true,
  checkForUpdates: true,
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
  return { locale, motion, previewFolder, previewLimitGb, previewCleanAfterMove, hardwareAcceleration, checkForUpdates };
}

export async function saveSettings(path: string, settings: AppSettings): Promise<void> {
  await writeFile(path, JSON.stringify(settings, null, 2), "utf8");
}
