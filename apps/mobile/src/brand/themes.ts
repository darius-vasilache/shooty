import { mainBrandOf, type ShootyProfile } from "@shooty/core";

/**
 * The phone dresses like the camera you shoot with: menus, colours, type and the live view of a
 * session take after that maker's own cameras, so the app feels like part of your kit. What the
 * app does is the same in every one. These are our own drawings in the spirit of each maker's
 * menus (no logos, no copied artwork); anything without a theme of its own wears Shooty's.
 */

export type BrandId = "shooty" | "canon" | "sony" | "nikon" | "fujifilm" | "panasonic";

/** The menu pages, in every theme. */
export const PAGES = ["shoot", "places", "cameras", "sync", "reports", "you"] as const;
export type Page = (typeof PAGES)[number];

export interface BrandTheme {
  id: BrandId;
  /** How the menu is laid out: tabs across the top (Canon), a rail of icons on the left (most others), or Shooty's own. */
  layout: "tabs-top" | "rail-left" | "shooty";
  /** How a selected row shows: filled with the accent, a light bar, or a frame. */
  selection: "fill" | "bar" | "frame";
  color: {
    bg: string;
    panel: string;
    fg: string;
    fg2: string;
    fg3: string;
    line: string;
    accent: string;
    onAccent: string;
    rec: string;
    /** Colour per menu page (Canon colours its tabs by kind; others use one accent). */
    page: Record<Page, string>;
  };
  font: { display: string; menu: string; menuBold: string; label: string; numbers: string };
  /** Menu text in capitals (Nikon, Panasonic) or as written. */
  upper: boolean;
  /**
   * The one corner radius of the look, for everything with a shape: buttons, sheets, chips,
   * rows, icon buttons. Nothing has corners of its own (dots and the clock QR excepted).
   */
  radius: number;
  /** The session's live view: corner marks, a centre box, or none. */
  frame: "corners" | "brackets" | "grid" | "none";
}

const one = (c: string): Record<Page, string> => ({ shoot: c, places: c, cameras: c, sync: c, reports: c, you: c });

export const THEMES: Record<BrandId, BrandTheme> = {
  shooty: {
    id: "shooty",
    layout: "shooty",
    selection: "frame",
    color: { bg: "#000000", panel: "#0B0B0B", fg: "#F2F2F2", fg2: "#A3A3A3", fg3: "#6B6B6B", line: "#262626", accent: "#FF453A", onAccent: "#000000", rec: "#FF453A", page: one("#FF453A") },
    font: { display: "Michroma_400Regular", menu: "Inter_400Regular", menuBold: "Inter_500Medium", label: "Tiny5_400Regular", numbers: "Michroma_400Regular" },
    upper: false,
    radius: 0,
    frame: "corners",
  },
  // Tabs across the top, coloured by kind; numbered pages; a grey bar with a red edge.
  canon: {
    id: "canon",
    layout: "tabs-top",
    selection: "bar",
    color: {
      bg: "#000000",
      panel: "#161616",
      fg: "#FFFFFF",
      fg2: "#C2C2C2",
      fg3: "#7A7A7A",
      line: "#2A2A2A",
      accent: "#D7141A",
      onAccent: "#FFFFFF",
      rec: "#E0161D",
      page: { shoot: "#D7141A", places: "#8A3FC6", cameras: "#2A6FDB", sync: "#18A39A", reports: "#E3A300", you: "#EF7A1A" },
    },
    font: { display: "BarlowSemiCondensed_600SemiBold", menu: "BarlowSemiCondensed_400Regular", menuBold: "BarlowSemiCondensed_600SemiBold", label: "BarlowSemiCondensed_600SemiBold", numbers: "BarlowSemiCondensed_600SemiBold" },
    upper: false,
    radius: 2,
    frame: "brackets",
  },
  // A rail of icons on the left, black panels, an orange bar under the choice.
  sony: {
    id: "sony",
    layout: "rail-left",
    selection: "fill",
    color: { bg: "#000000", panel: "#1A1A1A", fg: "#FFFFFF", fg2: "#BDBDBD", fg3: "#767676", line: "#2B2B2B", accent: "#F28C00", onAccent: "#000000", rec: "#F5332A", page: one("#F28C00") },
    font: { display: "InterTight_600SemiBold", menu: "InterTight_400Regular", menuBold: "InterTight_600SemiBold", label: "InterTight_600SemiBold", numbers: "InterTight_600SemiBold" },
    upper: false,
    radius: 0,
    frame: "corners",
  },
  // Yellow on charcoal, capitals, a yellow bar with black text.
  nikon: {
    id: "nikon",
    layout: "rail-left",
    selection: "fill",
    color: { bg: "#111111", panel: "#1E1E1E", fg: "#F4F4F4", fg2: "#BEBEBE", fg3: "#787878", line: "#2E2E2E", accent: "#FFD400", onAccent: "#111111", rec: "#E8262B", page: one("#FFD400") },
    font: { display: "ArchivoNarrow_700Bold", menu: "ArchivoNarrow_400Regular", menuBold: "ArchivoNarrow_600SemiBold", label: "ArchivoNarrow_600SemiBold", numbers: "ArchivoNarrow_600SemiBold" },
    upper: true,
    radius: 0,
    frame: "brackets",
  },
  // Quiet greys, a light bar with dark text, a green mark on the page.
  fujifilm: {
    id: "fujifilm",
    layout: "rail-left",
    selection: "bar",
    color: { bg: "#1B1B1B", panel: "#242424", fg: "#F2F2F2", fg2: "#B8B8B8", fg3: "#7C7C7C", line: "#333333", accent: "#2BB673", onAccent: "#0B0B0B", rec: "#E5352B", page: one("#2BB673") },
    font: { display: "IBMPlexSansCondensed_600SemiBold", menu: "IBMPlexSansCondensed_400Regular", menuBold: "IBMPlexSansCondensed_600SemiBold", label: "IBMPlexSansCondensed_600SemiBold", numbers: "IBMPlexSansCondensed_600SemiBold" },
    upper: false,
    radius: 3,
    frame: "grid",
  },
  // Deep blue-black, capitals, a blue bar.
  panasonic: {
    id: "panasonic",
    layout: "rail-left",
    selection: "fill",
    color: { bg: "#05070D", panel: "#101826", fg: "#F3F6FA", fg2: "#AEB8C6", fg3: "#6B7686", line: "#1E2938", accent: "#2E9BFF", onAccent: "#FFFFFF", rec: "#FF3B30", page: one("#2E9BFF") },
    font: { display: "RobotoCondensed_700Bold", menu: "RobotoCondensed_400Regular", menuBold: "RobotoCondensed_600SemiBold", label: "RobotoCondensed_600SemiBold", numbers: "RobotoCondensed_600SemiBold" },
    upper: true,
    radius: 2,
    frame: "corners",
  },
};

/** Dresses like the main camera (marked in the profile; older profiles: the first brand). */
export function themeFor(profile: Pick<ShootyProfile, "brands" | "mainBrand">): BrandTheme {
  const main = mainBrandOf(profile);
  return main && main in THEMES ? THEMES[main as BrandId] : THEMES.shooty;
}
