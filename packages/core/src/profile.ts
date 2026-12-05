import { z } from "zod";

/**
 * The Shooty profile: who you are and how you work, the same on the computer and the phone.
 * Filled by the first-start setup on either device; each device can hand it to the other
 * (a QR code, a file, or inside a phone report). No account and no server: combining two
 * copies is done here, field by field, the newest change winning.
 */

export const PROFILE_FORMAT = "shooty-profile";
export const PROFILE_VERSION = 1;

export const CAMERA_BRANDS = ["canon", "sony", "nikon", "fujifilm", "panasonic", "om", "leica", "apple", "samsung", "google", "dji", "gopro", "blackmagic", "other"] as const;
export const EDITORS = ["lightroom", "premiere", "resolve", "capture-one", "none"] as const;

const time = z.number().int().nonnegative();
const id = z.string().min(1).max(64);
const name = z.string().max(80);

const placeSchema = z.object({
  id,
  name,
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  radiusMeters: z.number().min(25).max(5000),
  updatedAt: time,
  /** Removed on some device: kept as a marker so the removal travels too. */
  deleted: z.boolean().optional(),
});

const memberSchema = z.object({ id, name, updatedAt: time, deleted: z.boolean().optional() });

const cameraSchema = z.object({
  /** The body's key as the desktop app reads it ("Canon EOS R7#…"). */
  id: z.string().min(1).max(200),
  label: name,
  nickname: name.optional(),
  owner: name.optional(),
  updatedAt: time,
  deleted: z.boolean().optional(),
});

/** Fields that are one value, each with the time it last changed. */
const SCALARS = ["name", "locale", "avatar", "work", "brands", "editor", "setupDone"] as const;
type Scalar = (typeof SCALARS)[number];

export const profileSchema = z.object({
  format: z.literal(PROFILE_FORMAT),
  version: z.literal(PROFILE_VERSION),
  /** When each one-value field last changed (ms); absent = never set. */
  updatedAt: z.record(z.string(), time).default({}),
  name: name.optional(),
  locale: z.enum(["system", "en", "ro"]).optional(),
  /** The pixel character, as its short code ("s1h0c1t0p0k0x0"). */
  avatar: z.string().regex(/^s\dh\dc\dt\dp\dk\dx\d$/).optional(),
  work: z.enum(["alone", "team"]).optional(),
  team: z.array(memberSchema).max(50).default([]),
  brands: z.array(z.enum(CAMERA_BRANDS)).max(CAMERA_BRANDS.length).optional(),
  cameras: z.array(cameraSchema).max(100).default([]),
  places: z.array(placeSchema).max(200).default([]),
  editor: z.enum(EDITORS).optional(),
  /** The first-start setup was finished (or skipped) on some device. */
  setupDone: z.boolean().optional(),
});

export type ShootyProfile = z.infer<typeof profileSchema>;
export type ProfilePlace = z.infer<typeof placeSchema>;
export type ProfileMember = z.infer<typeof memberSchema>;
export type ProfileCamera = z.infer<typeof cameraSchema>;

export const emptyProfile = (): ShootyProfile => ({ format: PROFILE_FORMAT, version: PROFILE_VERSION, updatedAt: {}, team: [], cameras: [], places: [] });

export function parseProfile(input: unknown): ShootyProfile | null {
  const result = profileSchema.safeParse(input);
  return result.success ? result.data : null;
}

/** Sets one-value fields and stamps them, so a later merge knows they're newer. */
export function setProfile(profile: ShootyProfile, patch: Partial<Pick<ShootyProfile, Scalar>>, now = Date.now()): ShootyProfile {
  const next: ShootyProfile = { ...profile, updatedAt: { ...profile.updatedAt } };
  for (const [key, value] of Object.entries(patch) as Array<[Scalar, unknown]>) {
    if (!(SCALARS as readonly string[]).includes(key)) continue;
    (next as Record<string, unknown>)[key] = value;
    next.updatedAt[key] = now;
  }
  return next;
}

/** Adds or changes an item of a list (places, team, cameras), stamped now. */
export function upsertItem<T extends { id: string; updatedAt: number }>(list: readonly T[], item: Omit<T, "updatedAt">, now = Date.now()): T[] {
  const next = { ...item, updatedAt: now } as T;
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? next : x)) : [...list, next];
}

/** Marks an item removed (the marker travels to the other device), stamped now. */
export function removeItem<T extends { id: string; updatedAt: number; deleted?: boolean }>(list: readonly T[], itemId: string, now = Date.now()): T[] {
  return list.map((x) => (x.id === itemId ? { ...x, deleted: true, updatedAt: now } : x));
}

/** The items still there. */
export const live = <T extends { deleted?: boolean }>(list: readonly T[]): T[] => list.filter((x) => !x.deleted);

function mergeList<T extends { id: string; updatedAt: number }>(a: readonly T[], b: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of [...a, ...b]) {
    const known = byId.get(item.id);
    if (!known || item.updatedAt > known.updatedAt) byId.set(item.id, item);
  }
  return [...byId.values()];
}

/**
 * Two copies of a profile into one: each one-value field from whichever changed it last;
 * places, team and cameras item by item (removals included). Order doesn't matter.
 */
export function mergeProfiles(a: ShootyProfile, b: ShootyProfile): ShootyProfile {
  const out: ShootyProfile = { ...emptyProfile(), updatedAt: {} };
  for (const key of SCALARS) {
    const ta = a.updatedAt[key] ?? -1;
    const tb = b.updatedAt[key] ?? -1;
    const from = tb > ta ? b : a;
    const t = Math.max(ta, tb);
    if (t >= 0) {
      (out as Record<string, unknown>)[key] = from[key];
      out.updatedAt[key] = t;
    }
  }
  out.team = mergeList(a.team, b.team);
  out.cameras = mergeList(a.cameras, b.cameras);
  out.places = mergeList(a.places, b.places);
  return out;
}

// ------------------------------------------------------------------ QR code

const QR_PREFIX = "SHOOTYPROFILE1:";

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** UTF-8 from the runtime (browsers, Node and React Native all have it); core's types don't assume a DOM. */
const runtime = globalThis as unknown as {
  TextEncoder: new () => { encode(text: string): Uint8Array };
  TextDecoder: new () => { decode(bytes: Uint8Array): string };
};

function toBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!;
    if (i + 1 < bytes.length) out += B64[(n >> 6) & 63]!;
    if (i + 2 < bytes.length) out += B64[n & 63]!;
  }
  return out;
}

function fromBase64Url(text: string): Uint8Array | null {
  const values: number[] = [];
  for (const ch of text) {
    const v = B64.indexOf(ch);
    if (v < 0) return null;
    values.push(v);
  }
  const bytes: number[] = [];
  for (let i = 0; i < values.length; i += 4) {
    const n = (values[i]! << 18) | ((values[i + 1] ?? 0) << 12) | ((values[i + 2] ?? 0) << 6) | (values[i + 3] ?? 0);
    bytes.push((n >> 16) & 255);
    if (i + 2 < values.length) bytes.push((n >> 8) & 255);
    if (i + 3 < values.length) bytes.push(n & 255);
  }
  return Uint8Array.from(bytes);
}

/**
 * The profile as text for a QR code (or to paste). Removed items older than a month are
 * left out to keep it small; a QR code holds about 2.9 KB, enough for dozens of places.
 */
export function encodeProfile(profile: ShootyProfile, now = Date.now()): string {
  const month = 30 * 24 * 3600_000;
  const recent = <T extends { deleted?: boolean; updatedAt: number }>(list: readonly T[]) => list.filter((x) => !x.deleted || now - x.updatedAt < month);
  const slim = { ...profile, team: recent(profile.team), cameras: recent(profile.cameras), places: recent(profile.places) };
  return QR_PREFIX + toBase64Url(new runtime.TextEncoder().encode(JSON.stringify(slim)));
}

export function decodeProfile(text: string): ShootyProfile | null {
  const t = text.trim();
  if (!t.startsWith(QR_PREFIX)) {
    // A profile file (JSON) works too.
    try {
      return parseProfile(JSON.parse(t));
    } catch {
      return null;
    }
  }
  const bytes = fromBase64Url(t.slice(QR_PREFIX.length));
  if (!bytes) return null;
  try {
    return parseProfile(JSON.parse(new runtime.TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ the pixel character

export const AVATAR_HAIR = ["short", "long", "bun", "curly", "buzz"] as const;
export const AVATAR_CAMERAS = ["dslr", "cinema", "phone"] as const;
export const AVATAR_EXTRAS = ["none", "cap", "beanie", "glasses", "headphones"] as const;
/** Palette sizes: skin, hair colour, top, trousers. */
export const AVATAR_PALETTES = { skin: 5, hairColor: 7, top: 8, pants: 4 } as const;

export interface AvatarCode {
  skin: number;
  hair: (typeof AVATAR_HAIR)[number];
  hairColor: number;
  top: number;
  pants: number;
  camera: (typeof AVATAR_CAMERAS)[number];
  accessory: (typeof AVATAR_EXTRAS)[number];
}

/** "s1h0c1t0p0k0x0": the character in 14 characters, for the profile and the phone. */
export function encodeAvatar(o: AvatarCode): string {
  return `s${o.skin}h${AVATAR_HAIR.indexOf(o.hair)}c${o.hairColor}t${o.top}p${o.pants}k${AVATAR_CAMERAS.indexOf(o.camera)}x${AVATAR_EXTRAS.indexOf(o.accessory)}`;
}

export function decodeAvatar(code: string): AvatarCode | null {
  const m = /^s(\d)h(\d)c(\d)t(\d)p(\d)k(\d)x(\d)$/.exec(code.trim());
  if (!m) return null;
  const [s, h, c, t, p, k, x] = m.slice(1).map(Number) as [number, number, number, number, number, number, number];
  const hair = AVATAR_HAIR[h];
  const camera = AVATAR_CAMERAS[k];
  const accessory = AVATAR_EXTRAS[x];
  const P = AVATAR_PALETTES;
  if (!hair || !camera || !accessory || s >= P.skin || c >= P.hairColor || t >= P.top || p >= P.pants) return null;
  return { skin: s, hair, hairColor: c, top: t, pants: p, camera, accessory };
}
