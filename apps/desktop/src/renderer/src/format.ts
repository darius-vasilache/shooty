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
export const isMac = (globalThis as { shooty?: { platform?: string } }).shooty?.platform === "darwin";
export const keys = { mod: isMac ? "⌘" : "Ctrl", shift: isMac ? "⇧" : "Shift" };

/** "18,4 MB", "1,2 GB", in the reader's number format. */
export function formatBytes(bytes: number, locale: string): string {
  const units = ["kilobyte", "megabyte", "gigabyte"] as const;
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return new Intl.NumberFormat(locale, { style: "unit", unit: units[unit], unitDisplay: "short", maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}

/**
 * The name of the folder the user picked, skipping the folders cameras make on a card
 * ("E:\\HLLYMLLY_APROAPE\\DCIM\\100CANON" → "HLLYMLLY_APROAPE"). Empty for a bare drive.
 */
export function rootFolderName(path: string): string {
  const CARD = /^(dcim|\d{3}[a-z_]{0,5}|\d{3}_\d{4}|private|avchd|m4root|clip|misc|xdroot|canonmsc|mp_root|sony|stream|bdmv|eos_digital)$/i;
  const parts = path.split(/[\\/]/).filter(Boolean);
  while (parts.length && CARD.test(parts[parts.length - 1]!)) parts.pop();
  const name = parts[parts.length - 1] ?? "";
  return /^[a-z]:$/i.test(name) ? "" : name;
}
