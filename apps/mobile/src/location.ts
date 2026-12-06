import type { TrackPoint } from "@shooty/core";
import { readText, removeText, writeText } from "./files";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

/**
 * Where you've been during a session: iOS wakes the app with new positions (also with the phone
 * in a pocket, between Start and Stop only), and they're appended to a file on the phone.
 */
export const LOCATION_TASK = "shooty-session-location";
const TRACK = "track.jsonl";

function append(points: Array<{ t: number; lat: number; lon: number; accuracyMeters?: number }>): void {
  if (!points.length) return;
  writeText(TRACK, (readText(TRACK) ?? "") + points.map((p) => JSON.stringify(p)).join("\n") + "\n");
}

try {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
    if (error || !data) return;
    append(
      data.locations.map((l) => ({
        t: Math.round(l.timestamp),
        lat: l.coords.latitude,
        lon: l.coords.longitude,
        ...(l.coords.accuracy != null ? { accuracyMeters: Math.round(l.coords.accuracy) } : {}),
      })),
    );
  });
} catch {
  // No background tasks here (the web preview): positions are taken in the foreground.
}

export type LocationAccess = "always" | "whenInUse" | "denied";

/**
 * Asks for location (then, for the pocket, "Always"); starts noting positions. `notice` is the
 * text of Android's ongoing notification while it notes, in the app's language.
 */
export async function startTracking(notice: string): Promise<LocationAccess> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== "granted") return "denied";
  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => ({ status: "denied" as const }));
  const options: Location.LocationTaskOptions = {
    accuracy: Location.Accuracy.Balanced,
    // A place change is tens of metres: no need to wake the phone more often.
    distanceInterval: 25,
    deferredUpdatesDistance: 50,
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.Other,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: "Shooty", notificationBody: notice },
  };
  try {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, options);
  } catch {
    // Web and simulators without the task: note where we are now, at least.
  }
  const now = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
  if (now) append([{ t: Math.round(now.timestamp), lat: now.coords.latitude, lon: now.coords.longitude }]);
  return bg.status === "granted" ? "always" : "whenInUse";
}

export async function stopTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
}

/** The positions noted since Start. */
export function readTrack(): TrackPoint[] {
  return (readText(TRACK) ?? "")
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as TrackPoint];
      } catch {
        return [];
      }
    });
}

export function clearTrack(): void {
  removeText(TRACK);
}

/** Where the phone is now, for "This place": a fresh fix if it comes within 8 s, else the last known one; null if none. */
export async function here(): Promise<{ lat: number; lon: number } | null> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== "granted" && (await Location.requestForegroundPermissionsAsync()).status !== "granted") return null;
    const fresh = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
    const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000));
    // A last known position only if it's recent and precise: an old one would put the place elsewhere.
    const p = (await Promise.race([fresh, late])) ?? (await Location.getLastKnownPositionAsync({ maxAge: 120_000, requiredAccuracy: 60 }).catch(() => null));
    return p ? { lat: p.coords.latitude, lon: p.coords.longitude } : null;
  } catch {
    return null;
  }
}

/**
 * Follows the position while a place is being saved, so the screen can show how precise it is
 * and only save a good one. Returns a stop function.
 */
export async function watchHere(onFix: (fix: { lat: number; lon: number; accuracy: number | null }) => void): Promise<() => void> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== "granted" && (await Location.requestForegroundPermissionsAsync()).status !== "granted") return () => undefined;
    const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 }, (p) =>
      onFix({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy ?? null }),
    );
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}
