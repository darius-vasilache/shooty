import { describe, expect, it } from "vitest";
import { describeReason, describeWarning } from "../src/i18n/describe.js";
import { CATALOGS, createTranslator, LOCALES, pluralCategory, resolveLocale, type Message } from "../src/i18n/index.js";
import { organize } from "../src/organize.js";
import { at, photo, report } from "./fixtures.js";

const placeholders = (message: Message): string[] => {
  const texts = typeof message === "string" ? [message] : [message.one, message.few ?? "", message.other];
  return [...new Set(texts.flatMap((t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)))].filter((p) => p !== "count").sort();
};

describe("catalogs", () => {
  it.each(LOCALES)("%s has the same keys, shapes and placeholders as English", (locale) => {
    const catalog = CATALOGS[locale];
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(CATALOGS.en).sort());
    for (const [key, source] of Object.entries(CATALOGS.en)) {
      const translated = catalog[key as keyof typeof catalog];
      expect(typeof translated, key).toBe(typeof source);
      expect(placeholders(translated), key).toEqual(placeholders(source));
    }
  });

  it("writes Romanian with comma-below ș/ț, never cedilla ş/ţ", () => {
    for (const message of Object.values(CATALOGS.ro)) {
      expect(JSON.stringify(message)).not.toMatch(/[şţŞŢ]/);
    }
  });

  it("gives every Romanian plural all three forms", () => {
    for (const [key, message] of Object.entries(CATALOGS.ro)) {
      if (typeof message !== "string") expect(message.few, key).toBeDefined();
    }
  });
});

describe("pluralCategory", () => {
  it("follows CLDR for Romanian", () => {
    const cases: Array<[number, string]> = [
      [0, "few"],
      [1, "one"],
      [2, "few"],
      [19, "few"],
      [20, "other"],
      [100, "other"],
      [101, "few"],
      [119, "few"],
      [120, "other"],
    ];
    for (const [n, expected] of cases) expect(pluralCategory("ro", n), String(n)).toBe(expected);
  });

  it("follows CLDR for English", () => {
    expect([0, 1, 2].map((n) => pluralCategory("en", n))).toEqual(["other", "one", "other"]);
  });
});

describe("translator", () => {
  const ro = createTranslator("ro");
  const en = createTranslator("en");

  it("picks plural forms and fills placeholders", () => {
    expect([1, 3, 20, 101].map((count) => ro.t("count.files", { count }))).toEqual([
      "1 fișier",
      "3 fișiere",
      "20 de fișiere",
      "101 fișiere",
    ]);
    expect(en.t("count.files", { count: 1 })).toBe("1 file");
    expect(ro.t("group.fallback", { seq: 4 })).toBe("Locul 4");
  });

  it("leaves unknown placeholders visible instead of failing", () => {
    expect(en.t("group.fallback")).toBe("Place {seq}");
  });

  it("describes reasons and warnings", () => {
    expect(describeReason("stay", ro)).toBe("Acolo unde ai stat o vreme");
    expect(describeWarning({ code: "clock-not-synced", clock: "Canon EOS R6", mediaCount: 25 }, ro)).toBe(
      "25 de fișiere de la „Canon EOS R6” folosesc ora camerei așa cum e setată, pentru că aparatul nu a fost sincronizat.",
    );
  });
});

describe("resolveLocale", () => {
  it("uses the explicit choice", () => {
    expect(resolveLocale("ro", ["en-US"])).toBe("ro");
  });

  it("follows the first supported system language", () => {
    expect(resolveLocale("system", ["de-DE", "ro-RO", "en-US"])).toBe("ro");
    expect(resolveLocale("system", ["en_GB"])).toBe("en");
  });

  it("falls back to English", () => {
    expect(resolveLocale("system", ["hu-HU"])).toBe("en");
    expect(resolveLocale("system")).toBe("en");
  });
});

describe("organize in Romanian", () => {
  it("names generated groups in the chosen language", () => {
    const plan = organize({
      operators: [{ id: "op1", reports: [report()] }],
      media: [photo("early", at(8)), photo("home", at(10, 15))],
      locale: "ro",
    });
    expect(plan.groups.map((g) => g.name)).toEqual(["Locul 1", "Locație necunoscută"]);
  });
});

describe("number formatting", () => {
  it("groups thousands the way each language writes them", () => {
    expect(createTranslator("en").t("count.files", { count: 12_345 })).toBe("12,345 files");
    expect(createTranslator("ro").t("count.files", { count: 12_345 })).toBe("12.345 de fișiere");
    expect(createTranslator("ro").t("count.files", { count: 12 })).toBe("12 fișiere");
  });
});

describe("warning labels", () => {
  it("shows the shooter's name, never the internal id", () => {
    const ro = createTranslator("ro");
    const text = describeWarning({ code: "operator-without-report", operatorId: "409bb909-5cf0-4246" }, ro, { operator: () => "Darius" });
    expect(text).toBe("Nu există niciun raport de pe telefon pentru „Darius”.");
    expect(text).not.toContain("409bb909");
  });
});
