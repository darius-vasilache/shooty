/**
 * Shooty design tokens. One source for the desktop app (CSS variables), the
 * phone app (React Native styles) and the website.
 *
 * Dark-first: shooters work in dark venues and late at night.
 */

export const color = {
  dark: {
    bg: "#0A0A0C",
    surface: "#121216",
    surfaceRaised: "#1A1A20",
    surfaceHover: "#22222A",
    border: "rgba(255, 255, 255, 0.07)",
    borderStrong: "rgba(255, 255, 255, 0.14)",
    text: "#F5F5F7",
    textMuted: "#A0A0AB",
    textFaint: "#6B6B76",
    /** "Rec" red: the light on a camera that's recording. */
    accent: "#FF453A",
    accentHover: "#FF6159",
    accentText: "#FFFFFF",
    accentSoft: "rgba(255, 69, 58, 0.14)",
    success: "#32D583",
    warning: "#FDB022",
    danger: "#F97066",
    /** Place kinds. */
    placeManual: "#B692F6",
    placePredefined: "#53B1FD",
    placeAuto: "#32D583",
    placeUnknown: "#7D7D87",
    overlay: "rgba(0, 0, 0, 0.6)",
  },
  light: {
    bg: "#FAFAFA",
    surface: "#FFFFFF",
    surfaceRaised: "#FFFFFF",
    surfaceHover: "#F2F2F4",
    border: "rgba(10, 10, 12, 0.08)",
    borderStrong: "rgba(10, 10, 12, 0.16)",
    text: "#0A0A0C",
    textMuted: "#5C5C66",
    textFaint: "#8E8E98",
    accent: "#E5342A",
    accentHover: "#CC2A21",
    accentText: "#FFFFFF",
    accentSoft: "rgba(229, 52, 42, 0.1)",
    success: "#12B76A",
    warning: "#DC6803",
    danger: "#D92D20",
    placeManual: "#7F56D9",
    placePredefined: "#1570EF",
    placeAuto: "#12B76A",
    placeUnknown: "#8E8E98",
    overlay: "rgba(10, 10, 12, 0.4)",
  },
} as const;

export type ColorScheme = keyof typeof color;
export type ColorToken = keyof (typeof color)["dark"];

export const font = {
  family: {
    sans: '"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
    mono: '"SF Mono", "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace',
  },
  size: { xs: 11, sm: 12, md: 13, base: 14, lg: 16, xl: 20, xxl: 28, display: 40 },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  tracking: { tight: "-0.02em", normal: "0", wide: "0.04em" },
} as const;

/** 4-point spacing scale. */
export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const;

export const radius = { sm: 6, md: 10, lg: 14, xl: 20, full: 999 } as const;

export const motion = {
  /** Snappy, slightly springy ease used for most transitions. */
  ease: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  duration: { fast: 120, base: 180, slow: 320 },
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
  vars["--ease"] = motion.ease;
  return vars;
}
