import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { MotionPreference } from "../../shared/types";

interface Prefs {
  motion: MotionPreference;
  setMotion(motion: MotionPreference): void;
}

const PrefsContext = createContext<Prefs | null>(null);

/** App-wide preferences other than language (see i18n.tsx), saved in settings.json. */
export function PrefsProvider({ children }: { children: ReactNode }) {
  const [motion, setMotionState] = useState<MotionPreference>("full");

  useEffect(() => {
    void window.shooty.getSettings().then((s) => setMotionState(s.motion));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.motion = motion;
  }, [motion]);

  const setMotion = useCallback((next: MotionPreference) => {
    setMotionState(next);
    void window.shooty.setSettings({ motion: next });
  }, []);

  const value = useMemo(() => ({ motion, setMotion }), [motion, setMotion]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const value = useContext(PrefsContext);
  if (!value) throw new Error("usePrefs outside PrefsProvider");
  return value;
}
