import { adoptEventTypes, emptyProfile, eventPresetSchema, parseProfile, type EventPreset, type ReportInput, type ShootyProfile } from "@shooty/core";
import { readText, writeText } from "./files";

/**
 * What the phone keeps, in its own documents folder: the profile (shared with the computer, event
 * types included), the session being recorded, and finished reports until they're sent. Nothing
 * leaves the phone unless the user sends it.
 */
export interface PhoneState {
  profile: ShootyProfile;
  /** Between Start and Stop. Track points live in their own file (location.ts). */
  session: ReportInput | null;
  /** Finished reports: file name and when. */
  reports: Array<{ file: string; name: string; at: number; places: number; points: number }>;
  /** The session is paused: no places are noted until it's resumed. */
  paused?: boolean;
}

const fresh = (): PhoneState => ({ profile: emptyProfile(), session: null, reports: [] });

/** Event types an earlier version kept next to the profile (now they live in it, to sync). */
function oldEventTypes(list: unknown): EventPreset[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((e) => {
    const parsed = eventPresetSchema.safeParse(e);
    return parsed.success ? [parsed.data] : [];
  });
}

export function loadState(): PhoneState {
  try {
    const text = readText("state.json");
    if (!text) return fresh();
    const raw = JSON.parse(text) as Partial<PhoneState> & { eventTypes?: unknown };
    const profile = adoptEventTypes(parseProfile(raw.profile) ?? emptyProfile(), oldEventTypes(raw.eventTypes));
    return { profile, session: raw.session ?? null, reports: raw.reports ?? [], paused: raw.paused === true };
  } catch {
    return fresh();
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
