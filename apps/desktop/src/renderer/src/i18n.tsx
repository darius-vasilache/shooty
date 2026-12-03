import {
  createTranslator,
  DEFAULT_LOCALE,
  resolveLocale,
  type Locale,
  type LocalePreference,
  type Translator,
} from "@shooty/core";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

interface I18n extends Translator {
  preference: LocalePreference;
  setPreference(preference: LocalePreference): void;
  /** BCP 47 tag for Intl formatting. */
  intlLocale: string;
}

const I18nContext = createContext<I18n | null>(null);

const INTL: Record<Locale, string> = { en: "en-GB", ro: "ro-RO" };

export function I18nProvider({ children }: { children: ReactNode }) {
  const [preference, setPref] = useState<LocalePreference>("system");
  const [system, setSystem] = useState<string[]>([]);

  useEffect(() => {
    void window.shooty.getSettings().then((s) => setPref(s.locale));
    void window.shooty.systemLanguages().then(setSystem);
  }, []);

  const setPreference = useCallback((next: LocalePreference) => {
    setPref(next);
    void window.shooty.setSettings({ locale: next });
  }, []);

  const value = useMemo<I18n>(() => {
    const locale = system.length || preference !== "system" ? resolveLocale(preference, system) : DEFAULT_LOCALE;
    document.documentElement.lang = locale;
    return { ...createTranslator(locale), preference, setPreference, intlLocale: INTL[locale] };
  }, [preference, system, setPreference]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n outside I18nProvider");
  return value;
}
