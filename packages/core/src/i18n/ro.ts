import type { en } from "./en.js";
import type { Catalog } from "./types.js";

/**
 * Română. Use comma-below ș/ț (U+0219, U+021B), never cedilla ş/ţ, and
 * Romanian quotes „…”. Plurals: one (1), few (0, 2–19, 101–119…), other
 * (20+, which takes "de": "20 de fișiere").
 */
export const ro = {
  "app.tagline": "Filmează oriunde. Acasă găsești totul deja sortat pe locații.",
  "app.madeIn": "Făcut în România 🇷🇴",

  "settings.language": "Limbă",
  "settings.language.system": "Limba sistemului",

  "group.unknown": "Locație necunoscută",
  "group.fallback": "Locul {seq}",

  "count.files": { one: "{count} fișier", few: "{count} fișiere", other: "{count} de fișiere" },
  "count.photos": { one: "{count} fotografie", few: "{count} fotografii", other: "{count} de fotografii" },
  "count.videos": { one: "{count} clip", few: "{count} clipuri", other: "{count} de clipuri" },
  "count.places": { one: "{count} locație", few: "{count} locații", other: "{count} de locații" },

  "reason.manual": "Ai ales această locație din telefon",
  "reason.place": "În raza unei locații configurate de tine",
  "reason.stay": "Acolo unde ai stat o vreme",
  "reason.shots": "Făcută împreună cu alte cadre din apropiere",
  "reason.transit": "Făcută pe drum; pusă lângă cel mai apropiat cadru în timp",
  "reason.no-gps": "Nu s-a înregistrat nicio locație la acel moment",
  "reason.unmatched": "Făcută între locații",

  "warning.clock-not-synced": {
    one: "Un fișier de la „{clock}” folosește ora camerei așa cum e setată, pentru că aparatul nu a fost sincronizat.",
    few: "{count} fișiere de la „{clock}” folosesc ora camerei așa cum e setată, pentru că aparatul nu a fost sincronizat.",
    other:
      "{count} de fișiere de la „{clock}” folosesc ora camerei așa cum e setată, pentru că aparatul nu a fost sincronizat.",
  },
  "warning.operator-without-report": "Nu există niciun raport de pe telefon pentru „{operator}”.",
  "warning.unknown-operator": {
    one: "Un fișier provine de la „{operator}”, care nu face parte din această sesiune.",
    few: "{count} fișiere provin de la „{operator}”, care nu face parte din această sesiune.",
    other: "{count} de fișiere provin de la „{operator}”, care nu face parte din această sesiune.",
  },

  "telemetry.title": "Ne ajuți să îmbunătățim Shooty?",
  "telemetry.body":
    "Trimite statistici anonime de utilizare: doar intervale precum „100–499 fișiere”, niciodată locații, nume sau fișiere. Le poți opri oricând.",
  "telemetry.accept": "Trimite statistici anonime",
  "telemetry.decline": "Nu, mulțumesc",
  "telemetry.details": "Vezi exact ce se trimite",
} as const satisfies Catalog<keyof typeof en>;
