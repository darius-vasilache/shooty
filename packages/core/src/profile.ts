import { z } from "zod";
import { eventPresetSchema, type EventPreset } from "./presets.js";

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
const name = z.string().max(80); // NAME_MAX

const placeSchema = z.object({
  id,
  name,
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  radiusMeters: z.number().min(25).max(5000), // PLACE_RADIUS_MIN..MAX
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

/**
 * An event type made or changed on some device. A change to one of Shooty's own keeps its id, so
 * it replaces that one everywhere. A removed item drops its preset and keeps only the marker: for
 * the user's own type it means deleted, for one of Shooty's it means "put back the original".
 */
const EVENT_TYPES_MAX = 100;
const eventTypeSchema = z
  .object({
    id: eventPresetSchema.shape.id,
    preset: eventPresetSchema.optional(),
    updatedAt: time,
    deleted: z.boolean().optional(),
  })
  .refine((x) => (x.deleted ? true : x.preset?.id === x.id), { message: "an event type needs its preset, with the same id" });

/** Fields that are one value, each with the time it last changed. */
const SCALARS = ["name", "locale", "avatar", "work", "brands", "mainBrand", "editor", "setupDone"] as const;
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
  /** The main camera (the phone dresses like it). Older profiles have none: see `mainBrandOf`. */
  mainBrand: z.enum(CAMERA_BRANDS).optional(),
  cameras: z.array(cameraSchema).max(100).default([]),
  places: z.array(placeSchema).max(200).default([]),
  /** Event types made or changed by the user (absent in profiles from older versions). */
  eventTypes: z.array(eventTypeSchema).max(EVENT_TYPES_MAX).default([]),
  editor: z.enum(EDITORS).optional(),
  /** The first-start setup was finished (or skipped) on some device. */
  setupDone: z.boolean().optional(),
});

export type ShootyProfile = z.infer<typeof profileSchema>;
export type ProfilePlace = z.infer<typeof placeSchema>;
export type ProfileMember = z.infer<typeof memberSchema>;
export type ProfileCamera = z.infer<typeof cameraSchema>;
export type ProfileEventType = z.infer<typeof eventTypeSchema>;

export const emptyProfile = (): ShootyProfile => ({ format: PROFILE_FORMAT, version: PROFILE_VERSION, updatedAt: {}, team: [], cameras: [], places: [], eventTypes: [] });

export const NAME_MAX = 80;
export const PLACE_RADIUS_MIN = 25;
export const PLACE_RADIUS_MAX = 5000;

export function parseProfile(input: unknown): ShootyProfile | null {
  const strict = profileSchema.safeParse(input);
  if (strict.success) return strict.data;
  // One bad item (a name typed too long, a rough GPS fix with a huge radius) must not throw the
  // whole profile away on either device: repair what can be repaired, drop what can't.
  const repaired = profileSchema.safeParse(repairProfile(input));
  return repaired.success ? repaired.data : null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const clip = (v: unknown) => (typeof v === "string" && v.length > NAME_MAX ? v.slice(0, NAME_MAX) : v);

function repairItems(list: unknown, item: z.ZodType, fix: (x: Record<string, unknown>) => Record<string, unknown>): unknown {
  if (!Array.isArray(list)) return undefined;
  return list.flatMap((x) => {
    if (!isRecord(x)) return [];
    const parsed = item.safeParse(fix(x));
    return parsed.success ? [parsed.data] : [];
  });
}

/** Keeps the profile's identity (format, version) and salvages every field and item it can. */
function repairProfile(input: unknown): unknown {
  if (!isRecord(input) || input.format !== PROFILE_FORMAT || input.version !== PROFILE_VERSION) return input;
  const out: Record<string, unknown> = { format: PROFILE_FORMAT, version: PROFILE_VERSION };
  const shape = profileSchema.shape;
  for (const key of ["updatedAt", "locale", "avatar", "work", "brands", "mainBrand", "editor", "setupDone"] as const) {
    const parsed = shape[key].safeParse(input[key]);
    if (parsed.success) out[key] = parsed.data;
  }
  const nameParsed = shape.name.safeParse(clip(input.name));
  if (nameParsed.success) out.name = nameParsed.data;
  out.team = repairItems(input.team, memberSchema, (x) => ({ ...x, name: clip(x.name) }));
  out.cameras = repairItems(input.cameras, cameraSchema, (x) => ({ ...x, label: clip(x.label), nickname: clip(x.nickname), owner: clip(x.owner) }));
  out.places = repairItems(input.places, placeSchema, (x) => ({
    ...x,
    name: clip(x.name),
    radiusMeters: typeof x.radiusMeters === "number" ? clampRadius(x.radiusMeters) : x.radiusMeters,
  }));
  // A broken event type (an older app's unknown icon, a name too long) drops alone.
  out.eventTypes = repairItems(input.eventTypes, eventTypeSchema, (x) => x);
  for (const key of ["team", "cameras", "places", "eventTypes"] as const) {
    const max = key === "team" ? 50 : key === "cameras" ? 100 : key === "eventTypes" ? EVENT_TYPES_MAX : 200;
    if (Array.isArray(out[key])) out[key] = (out[key] as unknown[]).slice(0, max);
  }
  return out;
}

/** A place's radius as the profile accepts it (a rough phone fix can ask for kilometres). */
export function clampRadius(meters: number): number {
  return Math.min(PLACE_RADIUS_MAX, Math.max(PLACE_RADIUS_MIN, Math.round(meters)));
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

export type CameraBrand = (typeof CAMERA_BRANDS)[number];

/**
 * The main camera: the brand marked as main if it's still among the brands, else the first one
 * (how older profiles and older phones said it).
 */
export function mainBrandOf(profile: Pick<ShootyProfile, "brands" | "mainBrand">): CameraBrand | undefined {
  const brands = profile.brands ?? [];
  return profile.mainBrand && brands.includes(profile.mainBrand) ? profile.mainBrand : brands[0];
}

/**
 * Sets the brands (and, if given, the main one) and keeps the main one valid: still among the
 * brands, and first in the list, so phones that read only `brands[0]` agree. Both are stamped.
 */
export function setBrands(profile: ShootyProfile, brands: readonly CameraBrand[], main?: CameraBrand, now = Date.now()): ShootyProfile {
  const unique = [...new Set(main ? [main, ...brands] : brands)];
  const current = mainBrandOf(profile);
  const keep = main ?? (current && unique.includes(current) ? current : unique[0]);
  const ordered = keep ? [keep, ...unique.filter((b) => b !== keep)] : unique;
  return setProfile(profile, { brands: ordered, mainBrand: keep }, now);
}

/** Team members with a name: a blank row (older computer versions saved them) means nobody. */
export const teamMembers = (profile: Pick<ShootyProfile, "team">): ProfileMember[] => live(profile.team).filter((m) => m.name.trim() !== "");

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
  out.eventTypes = mergeList(a.eventTypes, b.eventTypes);
  return out;
}

// ------------------------------------------------------------------ event types

/** The user's event types still there (their own, and their changes to Shooty's own). */
export function userEventTypes(profile: Pick<ShootyProfile, "eventTypes">): EventPreset[] {
  return profile.eventTypes.flatMap((x) => (!x.deleted && x.preset ? [x.preset] : []));
}

/** Saves a made or changed event type, stamped now; a change to one of Shooty's keeps its id. */
export function saveEventType(list: readonly ProfileEventType[], preset: EventPreset, now = Date.now()): ProfileEventType[] {
  const item: ProfileEventType = { id: preset.id, preset: { ...preset, builtIn: false }, updatedAt: now };
  return [...list.filter((x) => x.id !== preset.id), item];
}

/**
 * Deletes the user's event type, or puts one of Shooty's back as it shipped. Only a marker stays
 * (no preset), so the other device does the same after the next sync and the QR code stays small.
 */
export function dropEventType(list: readonly ProfileEventType[], id: string, now = Date.now()): ProfileEventType[] {
  return [...list.filter((x) => x.id !== id), { id, deleted: true, updatedAt: now }];
}

/** Whether the user changed this event type here or on the other device (it can be put back). */
export const hasOwnVersion = (profile: Pick<ShootyProfile, "eventTypes">, id: string): boolean => profile.eventTypes.some((x) => x.id === id && !x.deleted);

/**
 * Event types kept outside the profile by earlier versions (the phone's state, the computer's
 * settings), moved in once. Stamped 0 so anything already synced for the same id wins.
 */
export function adoptEventTypes(profile: ShootyProfile, presets: readonly EventPreset[]): ShootyProfile {
  const known = new Set(profile.eventTypes.map((x) => x.id));
  const fresh = presets.filter((p) => !known.has(p.id)).map((p) => ({ id: p.id, preset: { ...p, builtIn: false }, updatedAt: 0 }));
  return fresh.length ? { ...profile, eventTypes: [...profile.eventTypes, ...fresh].slice(0, EVENT_TYPES_MAX) } : profile;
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
 * left out to keep it small; a QR code holds about 2.9 KB (error correction L), enough for dozens
 * of places. Past that, `profileFitsQr` is false and the apps offer a file instead.
 */
export function encodeProfile(profile: ShootyProfile, now = Date.now()): string {
  const month = 30 * 24 * 3600_000;
  const recent = <T extends { deleted?: boolean; updatedAt: number }>(list: readonly T[]) => list.filter((x) => !x.deleted || now - x.updatedAt < month);
  // Six decimals is ~10 cm: plenty for a place, and it keeps the QR code small.
  const round = (v: number | undefined) => (v === undefined ? v : Math.round(v * 1e6) / 1e6);
  const places = recent(profile.places).map((p) => ({ ...p, lat: round(p.lat), lon: round(p.lon) }));
  const eventTypes = recent(profile.eventTypes).map(slimEventType);
  const slim = { ...profile, team: recent(profile.team), cameras: recent(profile.cameras), places, eventTypes };
  return QR_PREFIX + toBase64Url(new runtime.TextEncoder().encode(JSON.stringify(slim)));
}

/**
 * An event type without what reading fills back in anyway (empty description, no places, the
 * built-in flag), with its usual places' coordinates rounded like saved places: bytes in a QR code.
 */
function slimEventType(item: ProfileEventType): unknown {
  if (!item.preset) return item;
  const round = (v: number | undefined) => (v === undefined ? v : Math.round(v * 1e6) / 1e6);
  const { builtIn: _builtIn, description, places, ...rest } = item.preset;
  const preset = {
    ...rest,
    ...(description ? { description } : {}),
    ...(places.length ? { places: places.map((p) => ({ ...p, lat: round(p.lat), lon: round(p.lon) })) } : {}),
  };
  return { ...item, preset };
}

/** Bytes a version-40 QR code holds in byte mode at error correction L. */
export const PROFILE_QR_MAX_BYTES = 2953;

export function profileFitsQr(encoded: string): boolean {
  return encoded.length <= PROFILE_QR_MAX_BYTES;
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
