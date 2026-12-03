import { z } from "zod";

/**
 * Optional, anonymous usage statistics.
 *
 * - **Off by default.** Nothing is sent unless the user turns it on.
 * - This file is the complete list of what can ever be sent. Every event is a
 *   strict schema: unknown fields are rejected, so nothing extra can slip in.
 * - Never sent: locations, place names, file names or paths, camera serial
 *   numbers, notes, exact counts or exact times, or any persistent identifier.
 * - Counts are bucketed ("100-499") so a usage pattern can't single anyone out.
 * - Events are queued locally and sent only when online, so the apps keep
 *   working fully offline.
 */

export const COUNT_BUCKETS = ["0", "1-9", "10-99", "100-499", "500-999", "1000-4999", "5000+"] as const;
export type CountBucket = (typeof COUNT_BUCKETS)[number];

export function countBucket(n: number): CountBucket {
  if (n <= 0) return "0";
  if (n < 10) return "1-9";
  if (n < 100) return "10-99";
  if (n < 500) return "100-499";
  if (n < 1000) return "500-999";
  if (n < 5000) return "1000-4999";
  return "5000+";
}

export const DURATION_BUCKETS = ["<1h", "1-3h", "3-6h", "6-12h", "12h+"] as const;
export type DurationBucket = (typeof DURATION_BUCKETS)[number];

export function durationBucket(ms: number): DurationBucket {
  const hours = ms / 3_600_000;
  if (hours < 1) return "<1h";
  if (hours < 3) return "1-3h";
  if (hours < 6) return "3-6h";
  if (hours < 12) return "6-12h";
  return "12h+";
}

const count = z.enum(COUNT_BUCKETS);
const app = z.strictObject({
  surface: z.enum(["mobile", "desktop", "plugin-resolve", "plugin-premiere", "plugin-lightroom"]),
  platform: z.enum(["ios", "android", "macos", "windows", "linux"]),
  version: z.string().regex(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/),
});

export const telemetryEventSchema = z.discriminatedUnion("name", [
  z.strictObject({ name: z.literal("app_opened"), app }),
  z.strictObject({
    name: z.literal("session_finished"),
    app,
    duration: z.enum(DURATION_BUCKETS),
    places: count,
    cameras: count,
    syncMethods: z.array(z.enum(["qr", "ocr"])).max(2),
    usedManualLocation: z.boolean(),
    usedLogging: z.boolean(),
  }),
  z.strictObject({
    name: z.literal("organize_applied"),
    app,
    files: count,
    groups: count,
    operators: count,
    output: z.enum(["folders", "bins", "both"]),
    editors: z.array(z.enum(["resolve", "premiere", "lightroom"])).max(3),
    undone: z.boolean(),
  }),
  z.strictObject({
    name: z.literal("error"),
    app,
    /** A fixed error code from the app's own code, never a message. */
    code: z.string().regex(/^[a-z0-9_]{1,64}$/),
  }),
]);
export type TelemetryEvent = z.infer<typeof telemetryEventSchema>;

/** Returns the event if it is allowed to be sent, otherwise null. */
export function validateTelemetryEvent(event: unknown): TelemetryEvent | null {
  const result = telemetryEventSchema.safeParse(event);
  return result.success ? result.data : null;
}
