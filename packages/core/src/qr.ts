/**
 * Payload of the live QR code the phone shows for camera sync:
 * `shooty:v1:<sessionId>:<phoneEpochMs>`.
 */
const PREFIX = "shooty:v1:";
const SESSION_ID = /^[A-Za-z0-9_-]{4,64}$/;

export interface SyncPayload {
  sessionId: string;
  phoneTime: number;
}

export function encodeSyncPayload({ sessionId, phoneTime }: SyncPayload): string {
  if (!SESSION_ID.test(sessionId)) throw new Error("encodeSyncPayload: invalid session id");
  if (!Number.isSafeInteger(phoneTime) || phoneTime < 0) throw new Error("encodeSyncPayload: invalid time");
  return `${PREFIX}${sessionId}:${phoneTime}`;
}

/** Returns null for anything that is not a valid Shooty sync payload. */
export function decodeSyncPayload(text: string): SyncPayload | null {
  if (!text.startsWith(PREFIX)) return null;
  const parts = text.slice(PREFIX.length).split(":");
  if (parts.length !== 2) return null;
  const [sessionId, time] = parts as [string, string];
  if (!SESSION_ID.test(sessionId) || !/^\d{1,16}$/.test(time)) return null;
  const phoneTime = Number(time);
  return Number.isSafeInteger(phoneTime) ? { sessionId, phoneTime } : null;
}
