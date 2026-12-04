/** "+2 min 30 s", "−1 h 5 min", "+12 s". */
export function formatOffset(ms: number): string {
  const sign = ms < 0 ? "−" : "+";
  let s = Math.round(Math.abs(ms) / 1000);
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  const parts = [h ? `${h} h` : "", m ? `${m} min` : "", !h && s ? `${s} s` : ""].filter(Boolean);
  return `${sign}${parts.join(" ") || "0 s"}`;
}

export function formatTimeRange(from: number, to: number, locale: string, utcOffsetMinutes: number): string {
  const fmt = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  const shift = (t: number) => new Date(t + utcOffsetMinutes * 60_000);
  const a = fmt.format(shift(from));
  const b = fmt.format(shift(to));
  return a === b ? a : `${a} – ${b}`;
}

/** The end of a long path, which is the part people recognise: "…/Desktop/Shoot/Ana". */
export function shortPath(path: string, keep = 3): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts.length > keep ? `…/${parts.slice(-keep).join("/")}` : path;
}

/** Modifier keys as the user's platform writes them: ⌘ ⇧ on macOS, Ctrl Shift elsewhere. */
export const isMac = typeof window !== "undefined" && window.shooty?.platform === "darwin";
export const keys = { mod: isMac ? "⌘" : "Ctrl", shift: isMac ? "⇧" : "Shift" };
