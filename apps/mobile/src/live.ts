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
  try {
    mod = Platform.OS === "ios" ? (require("./liveActivity") as Module) : null;
  } catch {
    mod = null;
  }
  return mod;
};

type Live = ReturnType<Module["SessionLive"]["start"]>;
let current: Live | null = null;

export function startLive(props: SessionActivity): void {
  try {
    const m = load();
    if (!m) return;
    current = m.SessionLive.getInstances()[0] ?? m.SessionLive.start(props, "shooty://session");
    void current.update(props).catch(() => undefined);
  } catch {
    current = null;
  }
}

export function updateLive(props: SessionActivity): void {
  if (!current) return startLive(props);
  void current.update(props).catch(() => undefined);
}

export function endLive(): void {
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
