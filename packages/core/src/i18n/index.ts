import { en } from "./en.js";
import { ro } from "./ro.js";
import type { Message } from "./types.js";

export type { Catalog, Message, PluralMessage } from "./types.js";

export const LOCALES = ["en", "ro"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Each language's name in that language, for the language picker. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", ro: "Română" };

/** What the user picked in settings: a language, or follow the device. */
export type LocalePreference = Locale | "system";

export type MessageKey = keyof typeof en;
export type TranslateParams = Record<string, string | number>;

const catalogs: Record<Locale, Record<MessageKey, Message>> = { en, ro };

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/**
 * The language to show. `systemLanguages` are the device's preferred
 * languages in order (`navigator.languages`, Expo's `getLocales()`…).
 */
export function resolveLocale(preference: LocalePreference, systemLanguages: readonly string[] = []): Locale {
  if (preference !== "system") return preference;
  for (const tag of systemLanguages) {
    const language = tag.toLowerCase().split(/[-_]/)[0] ?? "";
    if (isLocale(language)) return language;
  }
  return DEFAULT_LOCALE;
}

export type PluralCategory = "one" | "few" | "other";

/**
 * CLDR plural rules for whole numbers. Implemented here rather than with
 * `Intl.PluralRules` so they behave the same on every JS engine (Hermes
 * included).
 */
export function pluralCategory(locale: Locale, n: number): PluralCategory {
  const abs = Math.abs(n);
  if (locale === "ro") {
    if (abs === 1) return "one";
    const mod100 = abs % 100;
    if (abs === 0 || (mod100 >= 1 && mod100 <= 19)) return "few";
    return "other";
  }
  return abs === 1 ? "one" : "other";
}

export interface Translator {
  locale: Locale;
  /** Plural messages pick their form from `params.count`. */
  t(key: MessageKey, params?: TranslateParams): string;
}

/** BCP 47 tags used for number and date formatting. */
export const INTL_TAG: Record<Locale, string> = { en: "en-GB", ro: "ro-RO" };

export function createTranslator(locale: Locale): Translator {
  const catalog = catalogs[locale];
  const numbers = new Intl.NumberFormat(INTL_TAG[locale]);
  return {
    locale,
    t(key, params = {}) {
      const message = catalog[key];
      let text: string;
      if (typeof message === "string") {
        text = message;
      } else {
        const count = Number(params.count ?? 0);
        const category = pluralCategory(locale, count);
        text = (category === "few" ? message.few : undefined) ?? (category === "one" ? message.one : message.other);
      }
      return text.replace(/\{(\w+)\}/g, (token, name: string) => {
        if (!(name in params)) return token;
        const value = params[name];
        return typeof value === "number" ? numbers.format(value) : String(value);
      });
    },
  };
}

/** Raw catalogs, for tooling and tests. */
export const CATALOGS = catalogs;
