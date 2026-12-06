import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo } from "react-native";

/** You › Animations, as on the computer (Settings › Animations). Kept in the phone's state.json. */
export type MotionPreference = "full" | "reduced";

const Context = createContext(false);

/**
 * Less motion when either asks for it: Shooty's own setting or the phone's Reduce Motion
 * (followed live, so changing it in Settings applies without a restart).
 */
export function MotionProvider({ preference, children }: { preference: MotionPreference; children: ReactNode }) {
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setSystem(v))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setSystem);
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  return <Context.Provider value={preference === "reduced" || system}>{children}</Context.Provider>;
}

/** True when animations should be left out: things change at once instead of sliding. */
export const useReducedMotion = () => useContext(Context);
