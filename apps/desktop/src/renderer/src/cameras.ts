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

/** Names the user gave cameras during review, by camera body; the files' own labels otherwise. */
export function renameCameras(scan: ScanResult, names: Readonly<Record<string, string>>): ScanResult {
  if (!Object.keys(names).length) return scan;
  const label = (clock: string, fallback: string) => names[cameraBody(clock)]?.trim() || fallback;
  return {
    ...scan,
    media: scan.media.map((file) => ({ ...file, cameraLabel: label(file.clock, file.cameraLabel) })),
    syncs: scan.syncs.map((point) => ({ ...point, cameraLabel: label(point.clock, point.cameraLabel) })),
  };
}
