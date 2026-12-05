/** Shooty's look on the phone: the desktop's variant A (black, Michroma, Tiny5, Inter, Rec red). */
export const color = {
  bg: "#000000",
  fg: "#F2F2F2",
  fg2: "#A3A3A3",
  fg3: "#6B6B6B",
  line: "#262626",
  rec: "#FF453A",
} as const;

export const font = {
  display: "Michroma_400Regular",
  label: "Tiny5_400Regular",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
} as const;

/** The same spacing scale as the desktop (4 … 48). */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;

export const type = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 48, color: color.fg, letterSpacing: 1 },
  title: { fontFamily: font.display, fontSize: 24, lineHeight: 32, color: color.fg },
  label: { fontFamily: font.label, fontSize: 13, letterSpacing: 1.5, color: color.fg2, textTransform: "uppercase" as const },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.fg },
  meta: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.fg2 },
};
