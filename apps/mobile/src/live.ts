import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";
import type { SessionActivity } from "./liveActivity";

/**
 * Starts, updates and ends the session's Live Activity. Quietly does nothing where there's none:
 * Android, the web preview, Expo Go (no widget extension there), iPhones that turned them off.
 */
type Module = typeof import("./liveActivity");
let mod: Module | null | undefined;
const load = (): Module | null => {
  if (mod !== undefined) return mod;
  // Look before loading: in Expo Go the native side isn't there, and loading it anyway is an
  // error the development build reports even when caught.
  if (Platform.OS !== "ios" || !requireOptionalNativeModule("ExpoWidgets")) return (mod = null);
  try {
    mod = require("./liveActivity") as Module;
  } catch {
    mod = null;
  }
  return mod;
};

type Live = ReturnType<Module["SessionLive"]["start"]>;
let current: Live | null = null;
/** Why the last start didn't work, as iOS said it (shown under You, to find out). */
let problem: string | null = null;

/** Whether this build can show a Live Activity, and what went wrong last time if it didn't. */
export function liveStatus(): { available: boolean; problem: string | null } {
  return { available: !!load(), problem };
}

export function startLive(props: SessionActivity): void {
  try {
    const m = load();
    if (!m) return;
    current = m.SessionLive.getInstances()[0] ?? m.SessionLive.start(props, "shooty://session");
    problem = null;
    void current.update(props).catch((e: unknown) => (problem = e instanceof Error ? e.message : String(e)));
  } catch (e) {
    current = null;
    problem = e instanceof Error ? e.message : String(e);
  }
}

export function updateLive(props: SessionActivity): void {
  if (!current) return startLive(props);
  void current.update(props).catch(() => undefined);
}

export function endLive(): void {
  if (!current && mod === undefined) return;
  const m = load();
  try {
    for (const a of m?.SessionLive.getInstances() ?? []) void a.end("immediate").catch(() => undefined);
  } catch {
    // Nothing to end.
  }
  current = null;
}

/** The buttons in the Live Activity / Dynamic Island: "marker" or "place". */
export function onLiveButton(listener: (target: string) => void): () => void {
  try {
    const sub = load()?.onLiveButton(listener);
    return () => sub?.remove();
  } catch {
    return () => undefined;
  }
}
