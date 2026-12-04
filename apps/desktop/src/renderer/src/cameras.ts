import type { ScanResult } from "../../shared/types.js";

export interface SessionCamera {
  id: string;
  label: string;
  trusted?: boolean;
}

export const cameraBody = (clock: string) => clock.split(":").slice(0, -2).join(":");

export function assignCameras(scan: ScanResult, overrides: ReadonlyMap<string, SessionCamera>): ScanResult {
  if (!overrides.size) return scan;
  const media = scan.media.map((file) => {
    const target = overrides.get(file.id);
    if (!target || target.id === cameraBody(file.clock)) return file;
    return {
      ...file,
      clock: `${target.id}:${file.kind}:${file.timeBasis}`,
      cameraLabel: target.label,
      trustedClock: !!target.trusted && file.timeBasis === "utc" && file.timeSource === "metadata",
    };
  });
  const byId = new Map(media.map((file) => [file.id, file]));
  const syncs = scan.syncs.map((point) => {
    const file = byId.get(point.mediaId);
    return file ? { ...point, clock: file.clock, cameraLabel: file.cameraLabel } : point;
  });
  return { ...scan, media, syncs };
}
