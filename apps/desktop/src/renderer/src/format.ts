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
