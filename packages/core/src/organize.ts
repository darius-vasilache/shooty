import { buildClockModel, unsyncedToPhoneTime, type ClockModel, type SyncPoint, type TimeBasis } from "./clock.js";
import { dbscan, NOISE } from "./cluster.js";
import { centroid, distanceMeters, weightedCentroid, type LatLon } from "./geo.js";
import { createTranslator, DEFAULT_LOCALE, type Locale } from "./i18n/index.js";
import type { Place, Report, Settings } from "./report.js";
import { detectStays, positionAt, type TrackPoint } from "./track.js";

export type OrganizeOptions = Settings;

export const DEFAULT_OPTIONS: OrganizeOptions = {
  radiusMeters: 200,
  minDwellMs: 5 * 60_000,
  maxGapMs: 10 * 60_000,
  minShotsForPlace: 5,
  maxAccuracyMeters: 250,
  transit: "nearest-in-time",
};

/** One photo or clip, as read by the desktop app. */
export interface MediaItem {
  id: string;
  operatorId: string;
  kind: "photo" | "video";
  /** Clock domain, matching `SyncPoint.clock`. */
  clock: string;
  /** Capture (or clip start) time in the camera's clock, epoch ms. */
  captureTime: number;
  timeBasis: TimeBasis;
  /** GPS written into the file by the camera itself (phones, some cameras). Wins over the phone's track. */
  position?: LatLon;
  /** The clock sets itself (a phone's network time with its time zone): no sync needed. */
  trustedClock?: boolean;
}

/** One person on the shoot: their phone reports (their media is matched to these). */
export interface OperatorInput {
  id: string;
  name?: string;
  reports: Report[];
}

export interface OrganizeInput {
  operators: OperatorInput[];
  media: MediaItem[];
  syncPoints?: SyncPoint[];
  /** Overrides the settings stored in the reports. */
  options?: Partial<OrganizeOptions>;
  /** Offline reverse geocoder used to name automatic places. */
  geocode?: (position: LatLon) => string | undefined;
  /**
   * Places added on the computer, during review. With coordinates they catch files like a
   * place from a phone; without, they're a name to send files to.
   */
  places?: Place[];
  /** Language of generated names ("Unknown location", "Place 3"). Default: English. */
  locale?: Locale;
  /**
   * Clocks the user corrected by hand: how many milliseconds the camera was fast (negative:
   * slow). A correction wins over sync photos for that clock, and the clock counts as synced.
   */
  clockOffsets?: Record<string, number>;
}

export type GroupKind = "manual" | "predefined" | "auto" | "unknown";

export type AssignmentReason =
  /** "Set current location" was active. */
  | "manual"
  /** Inside a predefined or manual place's radius. */
  | "place"
  /** At a place where the phone stopped for a while. */
  | "stay"
  /** Among several shots taken close together. */
  | "shots"
  /** Between places; attached to the nearest shot in time. */
  | "transit"
  /** No GPS fix close enough in time. */
  | "no-gps"
  /** Between places, with transit set to "unknown". */
  | "unmatched";

export interface PlanGroup {
  id: string;
  /** 1-based order by first shot; the unknown group is always last. */
  seq: number;
  name: string;
  kind: GroupKind;
  center?: LatLon;
  firstTime: number;
  lastTime: number;
  mediaIds: string[];
}

export interface Assignment {
  mediaId: string;
  groupId: string;
  /** Capture time converted to phone time. */
  phoneTime: number;
  reason: AssignmentReason;
  position?: LatLon;
  /** Where `position` came from: the shooter's phone track, or GPS stored in the file. */
  positionSource?: "track" | "file";
}

export type PlanWarning =
  | { code: "clock-not-synced"; clock: string; mediaCount: number }
  | { code: "operator-without-report"; operatorId: string }
  | { code: "unknown-operator"; operatorId: string; mediaCount: number };

export interface Plan {
  groups: PlanGroup[];
  /** Group id of each place in `OrganizeInput.places` (a place equal to a phone's shares its group). */
  placeIds: Record<string, string>;
  assignments: Assignment[];
  warnings: PlanWarning[];
  options: OrganizeOptions;
}

export const UNKNOWN_GROUP_ID = "unknown";

interface PlaceDraft {
  key: string;
  kind: "manual" | "predefined" | "auto";
  name?: string;
  center?: LatLon;
  radiusMeters?: number;
}

class PlaceRegistry {
  readonly places = new Map<string, PlaceDraft>();
  private nextDeclared = 1;
  private nextAuto = 1;

  constructor(private readonly defaultRadius: number) {}

  /** Adds a place from a report, merging it with an equal one from another report. */
  addDeclared(place: Place): string {
    const center = place.lat !== undefined && place.lon !== undefined ? { lat: place.lat, lon: place.lon } : undefined;
    const name = place.name.trim();
    for (const existing of this.places.values()) {
      if (existing.kind === "auto" || existing.name?.toLowerCase() !== name.toLowerCase()) continue;
      const radius = Math.max(existing.radiusMeters ?? this.defaultRadius, place.radiusMeters ?? this.defaultRadius);
      if (!existing.center || !center || distanceMeters(existing.center, center) <= radius) {
        existing.center ??= center;
        return existing.key;
      }
    }
    const key = `p${this.nextDeclared++}`;
    this.places.set(key, { key, kind: place.origin, name, center, radiusMeters: place.radiusMeters });
    return key;
  }

  addAuto(center: LatLon): string {
    const key = `a${this.nextAuto++}`;
    this.places.set(key, { key, kind: "auto", center });
    return key;
  }

  /** Nearest declared place whose radius contains the position. */
  findDeclared(position: LatLon): PlaceDraft | undefined {
    return this.nearest(position, (p) => p.kind !== "auto", (p) => p.radiusMeters ?? this.defaultRadius);
  }

  findAuto(position: LatLon): PlaceDraft | undefined {
    return this.nearest(position, (p) => p.kind === "auto", () => this.defaultRadius);
  }

  private nearest(
    position: LatLon,
    include: (p: PlaceDraft) => boolean,
    radius: (p: PlaceDraft) => number,
  ): PlaceDraft | undefined {
    let best: PlaceDraft | undefined;
    let bestDistance = Infinity;
    for (const place of this.places.values()) {
      if (!place.center || !include(place)) continue;
      const d = distanceMeters(position, place.center);
      if (d <= radius(place) && d < bestDistance) {
        best = place;
        bestDistance = d;
      }
    }
    return best;
  }
}

interface OperatorContext {
  track: TrackPoint[];
  /** Location events with place ids mapped to registry keys, sorted by time. */
  events: Array<{ t: number; placeKey: string | null }>;
  utcOffsetMinutes: number;
}

interface Work {
  media: MediaItem;
  phoneTime: number;
  position: LatLon | null;
  positionSource?: "track" | "file";
  placeKey?: string;
  reason?: AssignmentReason;
}

function definedOnly<T extends object>(value: Partial<T> | undefined): Partial<T> {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function activeManualPlace(events: OperatorContext["events"], t: number): string | null {
  let active: string | null = null;
  for (const event of events) {
    if (event.t > t) break;
    active = event.placeKey;
  }
  return active;
}

/**
 * Decides which place every photo and clip belongs to.
 *
 * Pure function: no file system, no network. The desktop app reads metadata,
 * calls this, shows the result for review, then moves files.
 */
export function organize(input: OrganizeInput): Plan {
  const allReports = input.operators.flatMap((o) => o.reports);
  const options: OrganizeOptions = {
    ...DEFAULT_OPTIONS,
    ...definedOnly(allReports[0]?.settings),
    ...definedOnly(input.options),
  };
  const warnings: PlanWarning[] = [];
  const registry = new PlaceRegistry(options.radiusMeters);

  // 1. Places declared on the phones, and each operator's merged timeline.
  const contexts = new Map<string, OperatorContext>();
  for (const operator of input.operators) {
    if (operator.reports.length === 0) warnings.push({ code: "operator-without-report", operatorId: operator.id });
    const track: TrackPoint[] = [];
    const events: OperatorContext["events"] = [];
    for (const report of operator.reports) {
      const keys = new Map(report.places.map((p) => [p.id, registry.addDeclared(p)]));
      for (const p of report.track) {
        if (p.accuracyMeters === undefined || p.accuracyMeters <= options.maxAccuracyMeters) track.push(p);
      }
      for (const e of report.locationEvents) {
        events.push({ t: e.t, placeKey: e.type === "set" ? keys.get(e.placeId)! : null });
      }
    }
    track.sort((a, b) => a.t - b.t);
    events.sort((a, b) => a.t - b.t);
    contexts.set(operator.id, {
      track,
      events,
      utcOffsetMinutes: operator.reports[0]?.utcOffsetMinutes ?? 0,
    });
  }

  const placeIds: Record<string, string> = {};
  for (const place of input.places ?? []) placeIds[place.id] = registry.addDeclared(place);

  // 2. Automatic places where any phone stopped for a while, merged across operators.
  const stays = [...contexts.values()]
    .flatMap((c) => detectStays(c.track, options.radiusMeters, options.minDwellMs))
    .filter((s) => !registry.findDeclared(s.center));
  const stayLabels = dbscan(stays, (s) => s.center, options.radiusMeters, 1);
  const stayClusters = new Map<number, typeof stays>();
  stays.forEach((s, i) => {
    const label = stayLabels[i]!;
    stayClusters.set(label, [...(stayClusters.get(label) ?? []), s]);
  });
  for (const cluster of stayClusters.values()) {
    registry.addAuto(weightedCentroid(cluster.map((s) => ({ position: s.center, weight: s.pointCount }))));
  }

  // 3. Camera time → phone time.
  const syncByClock = new Map<string, SyncPoint[]>();
  for (const p of input.syncPoints ?? []) syncByClock.set(p.clock, [...(syncByClock.get(p.clock) ?? []), p]);
  const models = new Map<string, ClockModel>([...syncByClock].map(([clock, points]) => [clock, buildClockModel(points)]));
  const unsynced = new Map<string, number>();
  const unknownOperators = new Map<string, number>();

  // 4. Manual overrides, declared places, stays.
  const work: Work[] = input.media.map((media) => {
    const context = contexts.get(media.operatorId);
    if (!context) unknownOperators.set(media.operatorId, (unknownOperators.get(media.operatorId) ?? 0) + 1);
    const model = models.get(media.clock);
    const fix = input.clockOffsets?.[media.clock];
    if (!model && fix === undefined && !media.trustedClock) unsynced.set(media.clock, (unsynced.get(media.clock) ?? 0) + 1);
    const phoneTime =
      fix !== undefined
        ? unsyncedToPhoneTime(media.captureTime, media.timeBasis, context?.utcOffsetMinutes ?? 0) - fix
        : model
          ? Math.round(model(media.captureTime))
          : unsyncedToPhoneTime(media.captureTime, media.timeBasis, context?.utcOffsetMinutes ?? 0);
    // The file's own GPS was taken at the moment of the shot; the track is interpolated.
    const tracked = context ? positionAt(context.track, phoneTime, options.maxGapMs, options.radiusMeters) : null;
    const position = media.position ?? tracked;
    const positionSource = media.position ? ("file" as const) : tracked ? ("track" as const) : undefined;
    const at = { media, phoneTime, position, ...(positionSource ? { positionSource } : {}) };

    const manual = context ? activeManualPlace(context.events, phoneTime) : null;
    if (manual) return { ...at, placeKey: manual, reason: "manual" };
    if (!position) return { ...at, reason: "no-gps" };
    const declared = registry.findDeclared(position);
    if (declared) return { ...at, placeKey: declared.key, reason: "place" };
    const auto = registry.findAuto(position);
    if (auto) return { ...at, placeKey: auto.key, reason: "stay" };
    return at;
  });

  for (const [clock, mediaCount] of unsynced) warnings.push({ code: "clock-not-synced", clock, mediaCount });
  for (const [operatorId, mediaCount] of unknownOperators) {
    warnings.push({ code: "unknown-operator", operatorId, mediaCount });
  }

  // 5. Bursts of shots at a short stop become places too. A position from the phone's track is
  //    interpolated, so it takes several shots together to call a spot a place; GPS written into
  //    the file is where that very shot was taken, so one is enough.
  const clusterShots = (pending: Work[], minPoints: number) => {
    const labels = dbscan(pending, (w) => w.position!, options.radiusMeters, minPoints);
    const keys = new Map<number, string>();
    pending.forEach((w, i) => {
      const label = labels[i]!;
      if (label === NOISE) return;
      if (!keys.has(label)) {
        const members = pending.filter((_, j) => labels[j] === label).map((m) => m.position!);
        const center = centroid(members);
        keys.set(label, registry.findAuto(center)?.key ?? registry.addAuto(center));
      }
      w.placeKey = keys.get(label)!;
      w.reason = "shots";
    });
  };
  clusterShots(work.filter((w) => !w.reason && w.position && w.positionSource === "track"), options.minShotsForPlace);
  clusterShots(work.filter((w) => !w.reason && w.position && w.positionSource === "file"), 1);

  // 6. Shots between places.
  const anchored = work.filter((w) => w.placeKey);
  for (const w of work) {
    if (w.reason) continue;
    if (options.transit === "unknown") {
      w.reason = "unmatched";
      continue;
    }
    let nearest: Work | undefined;
    for (const candidate of anchored) {
      if (candidate.media.operatorId !== w.media.operatorId) continue;
      if (!nearest || Math.abs(candidate.phoneTime - w.phoneTime) < Math.abs(nearest.phoneTime - w.phoneTime)) {
        nearest = candidate;
      }
    }
    if (nearest) {
      w.placeKey = nearest.placeKey!;
      w.reason = "transit";
    } else {
      w.reason = "unmatched";
    }
  }

  // 7. Groups, ordered by first shot and named.
  const byGroup = new Map<string, Work[]>();
  for (const w of work) {
    const key = w.placeKey ?? UNKNOWN_GROUP_ID;
    byGroup.set(key, [...(byGroup.get(key) ?? []), w]);
  }
  const firstTime = (ws: Work[]) => Math.min(...ws.map((w) => w.phoneTime));
  const orderedKeys = [...byGroup.keys()]
    .filter((k) => k !== UNKNOWN_GROUP_ID)
    .sort((a, b) => firstTime(byGroup.get(a)!) - firstTime(byGroup.get(b)!));
  if (byGroup.has(UNKNOWN_GROUP_ID)) orderedKeys.push(UNKNOWN_GROUP_ID);

  const { t } = createTranslator(input.locale ?? DEFAULT_LOCALE);
  const usedNames = new Map<string, number>();
  const uniqueName = (name: string): string => {
    const count = (usedNames.get(name.toLowerCase()) ?? 0) + 1;
    usedNames.set(name.toLowerCase(), count);
    return count === 1 ? name : `${name} ${count}`;
  };

  const groups: PlanGroup[] = orderedKeys.map((key, index) => {
    const members = byGroup.get(key)!.sort((a, b) => a.phoneTime - b.phoneTime);
    const seq = index + 1;
    const place = registry.places.get(key);
    const baseName =
      key === UNKNOWN_GROUP_ID
        ? t("group.unknown")
        : (place?.name ?? (place?.center && input.geocode?.(place.center)) ?? t("group.fallback", { seq }));
    return {
      id: key,
      seq,
      name: uniqueName(baseName),
      kind: place?.kind ?? "unknown",
      ...(place?.center ? { center: place.center } : {}),
      firstTime: members[0]!.phoneTime,
      lastTime: members[members.length - 1]!.phoneTime,
      mediaIds: members.map((m) => m.media.id),
    };
  });

  const assignments: Assignment[] = work.map((w) => ({
    mediaId: w.media.id,
    groupId: w.placeKey ?? UNKNOWN_GROUP_ID,
    phoneTime: w.phoneTime,
    reason: w.reason!,
    ...(w.position ? { position: w.position } : {}),
    ...(w.positionSource ? { positionSource: w.positionSource } : {}),
  }));

  return { groups, placeIds, assignments, warnings, options };
}
