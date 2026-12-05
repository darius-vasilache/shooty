import { emptyProfile, parseProfile, type ReportInput, type ShootyProfile } from "@shooty/core";
import { readText, writeText } from "./files";

/**
 * What the phone keeps, in its own documents folder: the profile (shared with the computer),
 * the session being recorded, and finished reports until they're sent. Nothing leaves the phone
 * unless the user sends it.
 */
export interface PhoneState {
  profile: ShootyProfile;
  /** Between Start and Stop. Track points live in their own file (location.ts). */
  session: ReportInput | null;
  /** Finished reports: file name and when. */
  reports: Array<{ file: string; name: string; at: number; places: number; points: number }>;
}

export function loadState(): PhoneState {
  try {
    const text = readText("state.json");
    if (!text) return { profile: emptyProfile(), session: null, reports: [] };
    const raw = JSON.parse(text) as Partial<PhoneState>;
    return { profile: parseProfile(raw.profile) ?? emptyProfile(), session: raw.session ?? null, reports: raw.reports ?? [] };
  } catch {
    return { profile: emptyProfile(), session: null, reports: [] };
  }
}

export function saveState(state: PhoneState): void {
  writeText("state.json", JSON.stringify(state));
}

/** A finished report as a `.shooty` file, ready to share. */
export function writeReport(name: string, json: string): string {
  const file = `${name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Shooty"}.shooty`;
  writeText(file, json);
  return file;
}
