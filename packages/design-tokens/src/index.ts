/**
 * Shooty design tokens. One source for the desktop app (CSS variables), the
 * phone app (React Native styles) and the website.
 *
 * Dark-first: shooters work in dark venues and late at night.
 */

export const color = {
  dark: {
    /** Pure black: the photos are the only light on screen. */
    bg: "#000000",
    surface: "#0A0A0A",
    surfaceRaised: "#121212",
    surfaceHover: "#161616",
    /** Hairlines that separate sections instead of boxes. */
    border: "#1F1F1F",
    borderStrong: "#333333",
    text: "#FFFFFF",
    /** 9.6:1 on black. */
    textMuted: "#B3B3B3",
    /** 6.2:1 on black: the faintest text allowed. */
    textFaint: "#8C8C8C",
    /** "Rec" red: the light on a camera that's recording. The one accent. */
    accent: "#FF453A",
    accentHover: "#FF5D53",
    /** Black on Rec red is 6.2:1; white would fail. */
    accentText: "#000000",
    accentSoft: "rgba(255, 69, 58, 0.14)",
    success: "#FFFFFF",
    warning: "#FF453A",
    danger: "#FF453A",
    /** Place kinds are told apart by label, not colour. */
    placeManual: "#FFFFFF",
    placePredefined: "#FFFFFF",
    placeAuto: "#B3B3B3",
    placeUnknown: "#8C8C8C",
    overlay: "rgba(0, 0, 0, 0.6)",
  },
  light: {
    bg: "#FFFFFF",
    surface: "#FAFAFA",
    surfaceRaised: "#FFFFFF",
    surfaceHover: "#F2F2F2",
    border: "#E6E6E6",
    borderStrong: "#CCCCCC",
    text: "#000000",
    textMuted: "#4D4D4D",
    textFaint: "#6B6B6B",
    accent: "#E5342A",
    accentHover: "#CC2A21",
    accentText: "#FFFFFF",
    accentSoft: "rgba(229, 52, 42, 0.1)",
    success: "#000000",
    warning: "#E5342A",
    danger: "#E5342A",
    placeManual: "#000000",
    placePredefined: "#000000",
    placeAuto: "#4D4D4D",
    placeUnknown: "#6B6B6B",
    overlay: "rgba(0, 0, 0, 0.4)",
  },
} as const;

export type ColorScheme = keyof typeof color;
export type ColorToken = keyof (typeof color)["dark"];

/**
 * Three faces, one job each. All are OFL, bundled with the apps (no network),
 * and cover Romanian: ă â î ș ț.
 * - display: Michroma, for the one big line per screen (titles, place names, counters).
 * - label: Tiny5, a pixel face for labels, numbers and navigation. Never sentences.
 * - sans: Inter, for everything people read.
 */
export const font = {
  family: {
    sans: '"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
    display: '"Michroma", "Inter Variable", system-ui, sans-serif',
    label: '"Tiny5", ui-monospace, Menlo, Consolas, monospace',
    mono: '"SF Mono", "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace',
  },
  size: { xs: 11, sm: 12, md: 13, base: 14, lg: 16, xl: 20, xxl: 28, display: 40, hero: 88 },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  tracking: { tight: "-0.02em", normal: "0", wide: "0.08em" },
  /** Display lines leave room for diacritics above capitals (Ă, Â, Î). */
  leading: { display: 1.12, body: 1.45 },
} as const;

/** 4-point spacing scale. */
export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const;

/** Hard corners everywhere; `full` is only for dots. */
export const radius = { sm: 0, md: 0, lg: 0, xl: 0, full: 999 } as const;

export const motion = {
  /** Fast start, long soft landing: an "expo out" curve. */
  ease: "cubic-bezier(0.16, 1, 0.3, 1)",
  duration: { fast: 150, base: 220, slow: 420 },
  /** Delay between letters of a revealed title, and between tiles. */
  stagger: { letter: 22, tile: 35 },
  /** Spring for React Native Reanimated (`withSpring`). */
  spring: { damping: 18, stiffness: 220, mass: 1 },
} as const;

export const shadow = {
  dark: {
    sm: "0 1px 2px rgba(0, 0, 0, 0.4)",
    md: "0 8px 24px rgba(0, 0, 0, 0.45)",
    lg: "0 24px 64px rgba(0, 0, 0, 0.55)",
  },
  light: {
    sm: "0 1px 2px rgba(16, 24, 40, 0.06)",
    md: "0 8px 24px rgba(16, 24, 40, 0.1)",
    lg: "0 24px 64px rgba(16, 24, 40, 0.16)",
  },
} as const;

const kebab = (s: string): string => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** All tokens as CSS custom properties, e.g. `--color-surface-raised`. */
export function cssVariables(scheme: ColorScheme = "dark"): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [name, value] of Object.entries(color[scheme])) vars[`--color-${kebab(name)}`] = value;
  for (const [name, value] of Object.entries(shadow[scheme])) vars[`--shadow-${name}`] = value;
  for (const [name, value] of Object.entries(font.size)) vars[`--font-size-${name}`] = `${value}px`;
  for (const [name, value] of Object.entries(space)) vars[`--space-${name}`] = `${value}px`;
  for (const [name, value] of Object.entries(radius)) vars[`--radius-${name}`] = `${value}px`;
  for (const [name, value] of Object.entries(motion.duration)) vars[`--duration-${name}`] = `${value}ms`;
  vars["--font-sans"] = font.family.sans;
  vars["--font-mono"] = font.family.mono;
  vars["--font-display"] = font.family.display;
  vars["--font-label"] = font.family.label;
  vars["--ease"] = motion.ease;
  return vars;
}
