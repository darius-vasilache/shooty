import type { LatLon } from "./geo.js";

/**
 * Reads a position from what people paste: plain coordinates, degrees-minutes-seconds, or a link
 * from Google Maps, Apple Maps or OpenStreetMap. Works offline: nothing is looked up.
 * Shortened links (maps.app.goo.gl, goo.gl/maps) hide the position and would need the internet,
 * so they return null.
 */
export function parseCoordinates(input: string): LatLon | null {
  const text = input.trim();
  if (!text) return null;

  const candidates: Array<[string | undefined, string | undefined]> = [];
  const take = (re: RegExp) => {
    const m = re.exec(text);
    if (m) candidates.push([m[1], m[2]]);
  };

  // Google: the pin's own position (!3d…!4d…) is more exact than the view's centre (@lat,lon).
  take(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  // OpenStreetMap: ?mlat=…&mlon=… (a marker) or #map=zoom/lat/lon.
  {
    const lat = /[?&]mlat=(-?\d+(?:\.\d+)?)/.exec(text)?.[1];
    const lon = /[?&]mlon=(-?\d+(?:\.\d+)?)/.exec(text)?.[1];
    if (lat && lon) candidates.push([lat, lon]);
  }
  take(/#map=\d+(?:\.\d+)?\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
  // Google ?q= / Apple ?ll=, ?q=, ?sll=, ?coordinate=, ?daddr=, ?query=
  take(/[?&](?:q|query|ll|sll|coordinate|daddr|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i);
  take(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);

  for (const [a, b] of candidates) {
    const position = valid(Number(a), Number(b));
    if (position) return position;
  }
  if (/^https?:\/\//i.test(text) || /goo\.gl|maps\.app/i.test(text)) return null;

  return parseDms(text) ?? parseDecimal(text);
}

/** "44.4268, 26.1025", "44,4268 26,1025", "44.4268 N 26.1025 E", "-33.85, 151.21". */
function parseDecimal(text: string): LatLon | null {
  // Decimal commas ("44,4268") are only read as such when a space or ";" separates the two numbers.
  const normalised = /\d,\d+\s*[;\s]\s*-?\d+,\d/.test(text) ? text.replace(/(\d),(\d)/g, "$1.$2").replace(/;/g, " ") : text;
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*°?\s*([EWV])?\s*$/i.exec(normalised);
  if (!m) return null;
  let lat = Number(m[1]);
  let lon = Number(m[3]);
  if (m[2]?.toUpperCase() === "S") lat = -Math.abs(lat);
  if (m[4] && /[WV]/i.test(m[4])) lon = -Math.abs(lon);
  return valid(lat, lon);
}

/** 44°25'36.5"N 26°06'09.0"E, with ′ ″ or ' " and N/S E/W (V for vest in Romanian). */
function parseDms(text: string): LatLon | null {
  const part = String.raw`(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*['′])?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|″|''))?\s*([NSEWV])`;
  const m = new RegExp(`^\\s*${part}\\s*[,;]?\\s*${part}\\s*$`, "i").exec(text);
  if (!m) return null;
  const value = (d?: string, mi?: string, s?: string, h?: string) => {
    const v = Number(d) + Number(mi ?? 0) / 60 + Number(s ?? 0) / 3600;
    return /[SWV]/i.test(h ?? "") ? -v : v;
  };
  const first = value(m[1], m[2], m[3], m[4]);
  const second = value(m[5], m[6], m[7], m[8]);
  // Either order: "26°E 44°N" works too.
  return /[NS]/i.test(m[4] ?? "") ? valid(first, second) : valid(second, first);
}

function valid(lat: number, lon: number): LatLon | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (lat === 0 && lon === 0) return null;
  return { lat, lon };
}

/**
 * A position for people to read, with the language's decimal mark: "44,4268 N · 26,1025 E" in
 * Romanian, "44.4268 N · 26.1025 E" in English. Four decimals (about 10 m) is as exact as a place
 * needs to look; the stored value keeps more. `intlTag` is a BCP 47 tag (`INTL_TAG[locale]`).
 */
export function formatPosition({ lat, lon }: LatLon, intlTag: string): string {
  const fmt = new Intl.NumberFormat(intlTag, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return `${fmt.format(Math.abs(lat))} ${lat < 0 ? "S" : "N"} · ${fmt.format(Math.abs(lon))} ${lon < 0 ? "W" : "E"}`;
}
