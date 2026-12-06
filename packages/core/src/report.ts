import { z } from "zod";

/**
 * The `.shooty` report: everything the phone records during a session.
 * Produced by the mobile app, consumed by the desktop app.
 *
 * Every time is phone time in epoch milliseconds.
 */
export const REPORT_FORMAT = "shooty-report";
export const REPORT_VERSION = 1;

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);
const epochMs = z.number().int().nonnegative();
const id = z.string().min(1).max(128);
const label = z.string().trim().min(1).max(200);

export const sessionIdSchema = z.string().regex(/^[A-Za-z0-9_-]{4,64}$/);

/** Grouping settings chosen before the shoot; the desktop app can override them. */
export const settingsSchema = z.object({
  /** Fixes within this distance count as the same place. */
  radiusMeters: z.number().positive().max(50_000),
  /** Time spent within `radiusMeters` before a place counts as a stop. */
  minDwellMs: z.number().int().nonnegative(),
  /** Longest gap between fixes that is still interpolated. */
  maxGapMs: z.number().int().positive(),
  /** Shots taken close together that form a place even without a long stop. */
  minShotsForPlace: z.number().int().min(1),
  /** Fixes less accurate than this are ignored. */
  maxAccuracyMeters: z.number().positive(),
  /** What happens to shots taken between places. */
  transit: z.enum(["nearest-in-time", "unknown"]),
});
export type Settings = z.infer<typeof settingsSchema>;

export const placeSchema = z
  .object({
    id,
    name: label,
    /** `predefined`: set up before the shoot. `manual`: created on the spot. */
    origin: z.enum(["predefined", "manual"]),
    lat: latitude.optional(),
    lon: longitude.optional(),
    radiusMeters: z.number().positive().max(50_000).optional(),
  })
  .refine((p) => (p.lat === undefined) === (p.lon === undefined), {
    message: "lat and lon must be given together",
  });
export type Place = z.infer<typeof placeSchema>;

export const trackPointSchema = z.object({
  t: epochMs,
  lat: latitude,
  lon: longitude,
  accuracyMeters: z.number().nonnegative().optional(),
});

/** "Set current location" and "back to automatic". */
export const locationEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("set"), t: epochMs, placeId: id }),
  z.object({ type: z.literal("auto"), t: epochMs }),
]);
export type LocationEvent = z.infer<typeof locationEventSchema>;

/**
 * Camera syncs done on the phone. A QR sync only records *that* it happened
 * (the time is inside the photographed QR code); an OCR sync carries what the
 * phone read off the camera's screen.
 */
export const syncSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("qr"), id, t: epochMs, cameraLabel: label.optional() }),
  z.object({
    method: z.literal("ocr"),
    id,
    t: epochMs,
    cameraLabel: label.optional(),
    displayed: z.enum(["clock", "timecode"]),
    rawText: z.string().max(100),
    /** For `clock`: the camera's wall-clock time as naive epoch ms. */
    cameraTime: epochMs.optional(),
    /** For `timecode`: `HH:MM:SS:FF` or `HH:MM:SS;FF`. */
    timecode: z
      .string()
      .regex(/^\d{2}:\d{2}:\d{2}[:;]\d{2}$/)
      .optional(),
  }),
]);
export type Sync = z.infer<typeof syncSchema>;

export const logEventSchema = z.object({
  id,
  t: epochMs,
  type: z.enum(["marker", "note", "in", "out", "good", "bad"]),
  text: z.string().max(2000).optional(),
  cameraLabel: label.optional(),
});
export type LogEvent = z.infer<typeof logEventSchema>;

/** The event type the session was started from (see presets). Kept small and self-contained. */
export const reportEventSchema = z.object({
  presetId: z.string().max(64).optional(),
  name: label,
  icon: z.string().max(32).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  /** Default output settings for the desktop app (folder template, folders/bins, GPS). */
  output: z
    .object({
      template: z.string().max(200).optional(),
      mode: z.enum(["folders", "bins", "both"]).optional(),
      writeGps: z.boolean().optional(),
    })
    .optional(),
});
export type ReportEvent = z.infer<typeof reportEventSchema>;

export const reportSchema = z
  .object({
    format: z.literal(REPORT_FORMAT),
    version: z.literal(REPORT_VERSION),
    sessionId: sessionIdSchema,
    /** Session start, phone time. */
    createdAt: epochMs,
    /** Phone's offset from UTC in minutes, east positive (UTC+2 → 120). */
    utcOffsetMinutes: z.number().int().min(-14 * 60).max(14 * 60),
    app: z.object({
      name: z.literal("shooty"),
      version: z.string().max(50),
      platform: z.enum(["ios", "android"]),
    }),
    operator: z.object({ name: label }).optional(),
    event: reportEventSchema.optional(),
    settings: settingsSchema.partial().default({}),
    places: z.array(placeSchema).default([]),
    track: z.array(trackPointSchema).default([]),
    locationEvents: z.array(locationEventSchema).default([]),
    syncs: z.array(syncSchema).default([]),
    logs: z.array(logEventSchema).default([]),
    /**
     * The phone's profile at the time, so the computer can combine it (see profile.ts). Kept
     * loose here (profile.ts has its own schema and repairs; importing it would tie the two
     * modules together): read it with `parseProfile(report.profile)`. A bad one never fails
     * the report.
     */
    profile: z.unknown().optional(),
  })
  .superRefine((report, ctx) => {
    const ids = new Set<string>();
    report.places.forEach((place, i) => {
      if (ids.has(place.id)) {
        ctx.addIssue({ code: "custom", path: ["places", i, "id"], message: `duplicate place id "${place.id}"` });
      }
      ids.add(place.id);
    });
    report.locationEvents.forEach((event, i) => {
      if (event.type === "set" && !ids.has(event.placeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["locationEvents", i, "placeId"],
          message: `unknown place "${event.placeId}"`,
        });
      }
    });
  });

/** A parsed report, with defaults filled in. */
export type Report = z.infer<typeof reportSchema>;
/** What a producer (the phone app) may write. */
export type ReportInput = z.input<typeof reportSchema>;

export class ReportError extends Error {
  constructor(readonly issues: readonly z.core.$ZodIssue[]) {
    super(`Invalid Shooty report:\n${z.prettifyError(new z.ZodError([...issues]))}`);
    this.name = "ReportError";
  }
}

/** Validates an already-parsed JSON value. Throws `ReportError`. */
export function parseReport(value: unknown): Report {
  const result = reportSchema.safeParse(value);
  if (!result.success) throw new ReportError(result.error.issues);
  return result.data;
}

/** Validates the text of a `.shooty` file. Throws `ReportError` or `SyntaxError`. */
export function parseReportJson(text: string): Report {
  return parseReport(JSON.parse(text));
}
