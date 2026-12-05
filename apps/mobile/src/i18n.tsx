import { createTranslator, resolveLocale, type Locale, type LocalePreference, type MessageKey, type TranslateParams } from "@shooty/core";
import { getLocales } from "expo-localization";
import { createContext, useContext, useMemo, type ReactNode } from "react";

/** The phone's language: the profile's choice, else the phone's own (English or Romanian). */
interface I18n {
  locale: Locale;
  t(key: MessageKey, params?: TranslateParams): string;
}

const Context = createContext<I18n>({ locale: "en", t: (key) => key });

export function I18nProvider({ preference, children }: { preference: LocalePreference; children: ReactNode }) {
  const value = useMemo(() => {
    const locale = resolveLocale(preference, getLocales().map((l) => l.languageTag));
    const { t } = createTranslator(locale);
    return { locale, t };
  }, [preference]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useI18n = () => useContext(Context);
