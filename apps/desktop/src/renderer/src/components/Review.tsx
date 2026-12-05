import {
  describeReason,
  describeWarning,
  formatLocalDate,
  isValidTemplate,
  KEEP_FILE_NAMES,
  live,
  organize,
  renderFileName,
  renderPathTemplate,
  type EventPreset,
  type GroupKind,
  type LatLon,
  type MessageKey,
  type OrganizeOptions,
  type Plan,
  type PlanGroup,
  type Report,
  type ShootyProfile,
  UNKNOWN_GROUP_ID,
} from "@shooty/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { COLOR_LABELS, type ApplyRequest, type Marks, type ReviewSnapshot, type ScanResult, type ScannedMedia, type SessionDefaults } from "../../../shared/types";
import { formatOffset, formatTimeRange, keys, rootFolderName, shortPath } from "../format";
import { useI18n } from "../i18n";
import { Button, ContextMenu, Icon, IconButton, Menu, Modal, ProgressLine, Reveal, Segmented, Select, Slider, TextAction, Toggle, useCountUp, type MenuItem } from "../ui";
import { assignCameras, cameraBody, renameCameras, type SessionCamera } from "../cameras";
import { PlaceGrid } from "./PlaceGrid";
import { PhotoViewer } from "./PhotoViewer";
import { CameraNameDialog, FixTimeDialog } from "./ReviewDialogs";
import { AddPlace, type NewPlace } from "./AddPlace";
import { activeShooters, operatorLabel, type OperatorDraft } from "./Setup";

const KIND_LABEL: Record<GroupKind, MessageKey> = {
  manual: "desktop.kind.manual",
  predefined: "desktop.kind.predefined",
  auto: "desktop.kind.auto",
  unknown: "desktop.kind.unknown",
};

/** Smallest tile width and the gap between tiles, as in styles.css. */
const TILE_MIN = 150;
const TILE_GAP = 3;

interface Props {
  operators: OperatorDraft[];
  scan: ScanResult;
  onBack(): void;
  onApply(request: ApplyRequest, groups: number): void;
  /** Where a reopened project left off. */
  initial?: ReviewSnapshot;
  /** Every change worth keeping, for the project file. */
  onSnapshot?(snapshot: ReviewSnapshot, places: number): void;
  /** Settings › Folders and names and grouping defaults. */
  defaults?: SessionDefaults;
  /** Saved places and camera nicknames from the profile. */
  profile?: ShootyProfile;
  /** The event type picked on the first screen; a phone report's own event wins. */
  eventType?: EventPreset;
}

export function Review({ operators, scan: originalScan, onBack, onApply, initial, onSnapshot, defaults, profile, eventType }: Props) {
  const { t, locale, intlLocale } = useI18n();
  const [cameraOverrides, setCameraOverrides] = useState(() => new Map<string, SessionCamera>(initial?.cameraOverrides ?? []));
  const [addedCameras, setAddedCameras] = useState<SessionCamera[]>(initial?.addedCameras ?? []);
  const [cameraTargets, setCameraTargets] = useState<string[]>([]);
  const [newCameraName, setNewCameraName] = useState("");
  // Camera names and clock corrections typed during review, keyed by camera body.
  // Nicknames from "My cameras" (or the model and its owner) first; names given in this session win.
  const [cameraNames, setCameraNames] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(
      live(profile?.cameras ?? []).flatMap((c) => {
        const name = c.nickname?.trim() || (c.owner?.trim() ? `${c.label} · ${c.owner.trim()}` : "");
        return name ? [[c.id, name]] : [];
      }),
    ),
    ...(initial?.cameraNames ?? {}),
  }));
  const [clockFix, setClockFix] = useState<Record<string, number>>(initial?.clockFix ?? {});
  const [renaming, setRenaming] = useState<string | null>(null);
  const [fixingTime, setFixingTime] = useState<string | null>(null);
  // A file's own time, typed in To check when only the file's date was known.
  // Tiles drawn again sharper in the background: render again so they take their new address.
  const [, setSharper] = useState(0);
  useEffect(() => window.shooty.onThumbsSharper(() => setSharper((n) => n + 1)), []);
  const [timeFix, setTimeFix] = useState<Record<string, number>>(initial?.timeFix ?? {});
  const [settingTime, setSettingTime] = useState<string | null>(null);
  const scan = useMemo(() => {
    const named = renameCameras(assignCameras(originalScan, cameraOverrides), cameraNames);
    if (!Object.keys(timeFix).length) return named;
    return { ...named, media: named.media.map((m) => (timeFix[m.id] !== undefined ? { ...m, captureTime: m.captureTime - timeFix[m.id]! } : m)) };
  }, [originalScan, cameraOverrides, cameraNames, timeFix]);
  const sessionCameras = useMemo(() => {
    const bodies = new Map<string, SessionCamera>();
    for (const file of originalScan.media) {
      const id = cameraBody(file.clock);
      if (!bodies.has(id) || file.trustedClock) bodies.set(id, { id, label: file.cameraLabel, trusted: !!file.trustedClock });
    }
    return [...bodies.values(), ...addedCameras].map((c) => (cameraNames[c.id] ? { ...c, label: cameraNames[c.id]! } : c));
  }, [originalScan, addedCameras, cameraNames]);
  const assignCamera = (ids: string[], camera?: SessionCamera) => {
    setCameraOverrides((previous) => {
      const next = new Map(previous);
      for (const id of ids) {
        if (camera) next.set(id, camera);
        else next.delete(id);
      }
      return next;
    });
  };
  const reports = useMemo(
    () => Object.fromEntries(operators.map((o) => [o.id, o.reports.flatMap((r) => (r.report ? [r.report] : []))])) as Record<string, Report[]>,
    [operators],
  );
  const firstReport = Object.values(reports).flat()[0];
  const utcOffset = firstReport?.utcOffsetMinutes ?? -new Date().getTimezoneOffset();

  const [options, setOptions] = useState<Pick<OrganizeOptions, "radiusMeters" | "minDwellMs" | "transit">>(initial?.options ?? {
    radiusMeters: firstReport?.settings.radiusMeters ?? eventType?.settings.radiusMeters ?? defaults?.radiusMeters ?? 200,
    minDwellMs: firstReport?.settings.minDwellMs ?? eventType?.settings.minDwellMs ?? defaults?.minDwellMs ?? 5 * 60_000,
    transit: firstReport?.settings.transit ?? eventType?.settings.transit ?? defaults?.transit ?? "nearest-in-time",
  });
  const [names, setNames] = useState<Record<string, string>>(initial?.names ?? {});
  const [destination, setDestination] = useState(() => initial?.destination ?? parentFolder(operators.find((o) => o.folders.length)?.folders[0] ?? ""));
  const multi = operators.filter((o) => o.folders.length).length > 1;
  const event = firstReport?.event ?? (eventType ? { presetId: eventType.id, name: eventType.name, icon: eventType.icon, color: eventType.color, output: eventType.output } : undefined);
  const eventTemplate = event?.output?.template && isValidTemplate(event.output.template) ? event.output.template : undefined;
  const [template, setTemplate] = useState(
    () =>
      initial?.template ??
      (() => {
        // The event type's layout, else Settings' default; a team gets a folder per person.
        const base = eventTemplate ?? defaults?.folderTemplate ?? "{seq} - {place}";
        return multi && !base.includes("{operator}") ? `${base}/{operator}` : base;
      })(),
  );
  const [fileTemplate, setFileTemplate] = useState(() => initial?.fileTemplate ?? defaults?.fileNameTemplate ?? KEEP_FILE_NAMES);
  const [writeGps, setWriteGps] = useState(initial?.writeGps ?? event?.output?.writeGps ?? defaults?.writeGps ?? true);
  const [folder, setFolder] = useState(() => {
    if (initial?.folder !== undefined) return initial.folder;
    if (event?.name) return event.name;
    // The folder the user brought ("Nunta Ioana", "HLLYMLLY_APROAPE"), past card folders like DCIM.
    const root = rootFolderName(operators.find((o) => o.folders.length)?.folders[0] ?? "");
    if (root) return root;
    const first = scan.media.reduce((min, m) => Math.min(min, m.captureTime), Number.POSITIVE_INFINITY);
    const date = Number.isFinite(first) ? formatLocalDate(first, utcOffset) : "";
    return [sessionLabel(scan.media, t), date].filter(Boolean).join(" ");
  });
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState("all");
  const [memberFilter, setMemberFilter] = useState("all");
  const [confirming, setConfirming] = useState(false);
  // Log profiles are found while a clip's tile is drawn; ask once it has loaded.
  const [clipLogs, setClipLogs] = useState<Record<string, NonNullable<ScannedMedia["log"]>>>({});
  // Tiles whose preview has arrived (or failed): the rest show a loading line.
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
  // Pausing previews frees a slow laptop (or a busy NAS) while you work; it carries over to the next scan.
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    void window.shooty.previewStats().then((s) => setPaused(s.paused));
  }, []);
  const togglePaused = () => {
    const next = !paused;
    setPaused(next);
    void window.shooty.pausePreviews(next);
  };
  const markReady = (id: string) => setReady((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  const [active, setActive] = useState<string | null>(null);
  // The user's own decisions: file → place id, or CHECK. They win over the plan.
  const [overrides, setOverrides] = useState<Record<string, string>>(initial?.overrides ?? {});
  const [checkFilter, setCheckFilter] = useState<CheckReason | "all">("all");
  const [checkShowAll, setCheckShowAll] = useState(false);
  const [checkOutput, setCheckOutput] = useState<"stay" | "folder">(initial?.checkOutput ?? "stay");
  const nameRefs = useRef(new Map<string, HTMLTextAreaElement>());
  // Places added during review. With a position they catch files like a phone's place.
  const [userPlaces, setUserPlaces] = useState<Array<NewPlace & { id: string }>>(
    () =>
      initial?.userPlaces ??
      // The event type's usual places: with a position they catch files; without, files can be sent to them.
      (eventType?.places ?? []).map((p, i) => ({
        id: `type-${i + 1}`,
        name: p.name,
        radiusMeters: p.radiusMeters ?? eventType?.settings.radiusMeters ?? defaults?.radiusMeters ?? 200,
        ...(p.lat !== undefined && p.lon !== undefined ? { position: { lat: p.lat, lon: p.lon } } : {}),
      })),
  );
  const [adding, setAdding] = useState(false);
  const [locationTargets, setLocationTargets] = useState<string[]>([]);
  // A place whose real position is being set from its ⋯ menu.
  const [positioning, setPositioning] = useState<{ groupId: string; place: NewPlace } | null>(null);
  // Selection, and what the user marked. Marks are written as XMP when files move.
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const anchorId = useRef<string | null>(null);
  const [marks, setMarks] = useState<Record<string, Marks>>(initial?.marks ?? {});
  const [contextAt, setContextAt] = useState<{ x: number; y: number } | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  // A copied location: the place it belongs to and, if known, the exact position.
  const [clipboard, setClipboard] = useState<{ groupId: string; position?: LatLon; fileName: string } | null>(null);
  const [pastedGps, setPastedGps] = useState<Record<string, LatLon>>(initial?.pastedGps ?? {});
  const stageRef = useRef<HTMLElement>(null);
  // Two full rows of tiles per place, whatever the window width: the last slot is "+N files".
  const [columns, setColumns] = useState(4);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const style = getComputedStyle(stage);
      const width = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      setColumns(Math.max(2, Math.floor((width + TILE_GAP) / (TILE_MIN + TILE_GAP))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  const PREVIEW = columns * 2 - 1;
  const sectionRefs = useRef(new Map<string, HTMLElement>());

  const media = useMemo(() => new Map(scan.media.map((m) => [m.id, m])), [scan.media]);

  // A clock corrected by hand applies to every clock of that camera (photos and clips alike).
  const clockOffsets = useMemo(() => {
    const out: Record<string, number> = {};
    for (const m of scan.media) {
      const fix = clockFix[cameraBody(m.clock)];
      if (fix !== undefined) out[m.clock] = fix;
    }
    return out;
  }, [scan, clockFix]);
  const plan: Plan = useMemo(
    () =>
      organize({
        operators: operators.filter((o) => o.folders.length).map((o) => ({ id: o.id, name: o.name, reports: reports[o.id] ?? [] })),
        media: scan.media,
        syncPoints: scan.syncs,
        clockOffsets,
        options,
        locale,
        places: [
          ...userPlaces.flatMap((p) =>
            p.position ? [{ id: p.id, name: p.name, origin: "manual" as const, lat: p.position.lat, lon: p.position.lon, radiusMeters: p.radiusMeters }] : [],
          ),
          // "My places" (studio, a venue you often shoot at) catch files like a phone's place.
          ...live(profile?.places ?? []).flatMap((p) =>
            p.lat !== undefined && p.lon !== undefined ? [{ id: `saved-${p.id}`, name: p.name, origin: "predefined" as const, lat: p.lat, lon: p.lon, radiusMeters: p.radiusMeters }] : [],
          ),
        ],
      }),
    [operators, reports, scan, clockOffsets, options, locale, userPlaces, profile],
  );
  // A user place's group: the plan's (it may have merged with a phone's place of the same name), or its own id.
  const userGroupIds = useMemo(() => new Map(userPlaces.map((p) => [plan.placeIds[p.id] ?? p.id, p])), [userPlaces, plan]);
  const assignments = useMemo(() => new Map(plan.assignments.map((a) => [a.mediaId, a])), [plan]);
  // Places found from the track or files are named after what's there ("Biserica Sf. Nicolae"),
  // offline, from the downloaded region or the world map; the user's own name always wins.
  const [autoNames, setAutoNames] = useState<Record<string, string>>({});
  const autoSpots = useMemo(() => plan.groups.filter((g) => g.kind === "auto" && g.center), [plan]);
  const spotsKey = autoSpots.map((g) => `${g.id}@${g.center!.lat.toFixed(4)},${g.center!.lon.toFixed(4)}`).join("|");
  useEffect(() => {
    if (!autoSpots.length) return;
    let live = true;
    void window.shooty.placeNames(autoSpots.map((g) => g.center!), options.radiusMeters, locale).then((found) => {
      if (!live) return;
      const next: Record<string, string> = {};
      const used = new Map<string, number>();
      autoSpots.forEach((g, i) => {
        const name = found[i];
        if (!name) return;
        // Two places by the same church: "Biserica…" and "Biserica… 2".
        const n = (used.get(name) ?? 0) + 1;
        used.set(name, n);
        next[g.id] = n > 1 ? `${name} ${n}` : name;
      });
      setAutoNames(next);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spotsKey, locale]);
  const groupName = (g: PlanGroup) => names[g.id]?.trim() || autoNames[g.id] || g.name;
  const cameraName = (label: string | undefined) => label || t("desktop.camera.unknown");

  const operatorName = useMemo(() => {
    const solo = activeShooters(operators).length <= 1;
    return new Map(operators.map((o, i) => [o.id, operatorLabel(o, i, t, solo)]));
  }, [operators, t]);
  // Where each file ends up. Files with no location or an uncertain time wait in "To check"
  // until the user decides; they are never sorted on a guess.
  const placement = useMemo(() => {
    const where = new Map<string, string>();
    const why = new Map<string, CheckReason>();
    for (const a of plan.assignments) {
      const m = media.get(a.mediaId)!;
      const own = overrides[a.mediaId];
      if (own) {
        where.set(a.mediaId, plan.placeIds[own] ?? own);
        if (own === CHECK) why.set(a.mediaId, "manual");
      } else if (a.groupId === UNKNOWN_GROUP_ID) {
        where.set(a.mediaId, CHECK);
        why.set(a.mediaId, "location");
      } else if (m.timeSource === "file" && timeFix[a.mediaId] === undefined) {
        where.set(a.mediaId, CHECK);
        why.set(a.mediaId, "time");
      } else where.set(a.mediaId, a.groupId);
    }
    return { where, why };
  }, [plan, media, overrides, timeFix]);

  // Places with whatever is left in them, numbered again in time order.
  const places = useMemo(() => {
    const byId = new Map<string, string[]>();
    for (const [id, groupId] of placement.where) {
      if (groupId === CHECK) continue;
      const files = byId.get(groupId);
      if (files) files.push(id);
      else byId.set(groupId, [id]);
    }
    const time = (id: string) => assignments.get(id)!.phoneTime;
    const withFiles = plan.groups
      .filter((g) => g.id !== UNKNOWN_GROUP_ID && byId.has(g.id))
      .map((g) => {
        const ids = byId.get(g.id)!.sort((a, b) => time(a) - time(b));
        return { ...g, mediaIds: ids, firstTime: time(ids[0]!), lastTime: time(ids[ids.length - 1]!) };
      })
    // Places the user added that the plan doesn't know (no position, or nothing within reach):
    // with files they sort in by time like any place; empty ones are listed last, ready to receive files.
    const shown = new Set(withFiles.map((g) => g.id));
    const empty: PlanGroup[] = [];
    for (const [id, p] of userGroupIds) {
      if (shown.has(id)) continue;
      const ids = (byId.get(id) ?? []).sort((a, b) => time(a) - time(b));
      if (ids.length) withFiles.push({ id, seq: 0, name: p.name, kind: "manual", firstTime: time(ids[0]!), lastTime: time(ids[ids.length - 1]!), mediaIds: ids });
      else empty.push({ id, seq: 0, name: p.name, kind: "manual", firstTime: Number.POSITIVE_INFINITY, lastTime: Number.POSITIVE_INFINITY, mediaIds: [] });
    }
    withFiles.sort((a, b) => a.firstTime - b.firstTime);
    return [...withFiles, ...empty].map((g, i) => ({ ...g, seq: i + 1 }));
  }, [plan, placement, assignments, userGroupIds]);

  // Everything worth keeping, reported on each change so the project file stays current.
  const snapshotRef = useRef(onSnapshot);
  snapshotRef.current = onSnapshot;
  const filledPlaces = places.filter((p) => p.mediaIds.length).length;
  useEffect(() => {
    snapshotRef.current?.(
      {
        options,
        names,
        destination,
        template,
        fileTemplate,
        writeGps,
        folder,
        overrides,
        checkOutput,
        userPlaces,
        marks,
        pastedGps,
        cameraOverrides: [...cameraOverrides],
        addedCameras,
        cameraNames,
        clockFix,
        timeFix,
      },
      filledPlaces,
    );
  }, [options, names, destination, template, fileTemplate, writeGps, folder, overrides, checkOutput, userPlaces, marks, pastedGps, cameraOverrides, addedCameras, cameraNames, clockFix, timeFix, filledPlaces]);

  const checkIds = useMemo(
    () => [...placement.where].filter(([, g]) => g === CHECK).map(([id]) => id).sort((a, b) => assignments.get(a)!.phoneTime - assignments.get(b)!.phoneTime),
    [placement, assignments],
  );
  const checkFolder = t("desktop.check.folderName");

  // For file names: the event's name (or the session folder's), the shot's local time, the old name.
  const eventName = event?.name ?? (folder.trim() || undefined);
  const localTime = (ms: number) => new Date(ms + utcOffset * 60_000).toISOString().slice(11, 19).replace(/:/g, "-");
  const stem = (name: string) => name.replace(/\.[^.]+$/, "");

  const moves = useMemo(
    () => [
      ...places.flatMap((g) =>
        g.mediaIds.map((id, index) => {
          const m = media.get(id)!;
          const a = assignments.get(id)!;
          const vars = {
            seq: g.seq,
            place: groupName(g),
            date: formatLocalDate(a.phoneTime, utcOffset),
            operator: operatorName.get(m.operatorId),
            camera: cameraName(m.cameraLabel),
            event: eventName,
          };
          return {
            mediaId: id,
            place: `${String(g.seq).padStart(2, "0")} - ${groupName(g)}`,
            segments: renderPathTemplate(template, vars),
            ...(fileTemplate !== KEEP_FILE_NAMES
              ? { fileName: renderFileName(fileTemplate, { ...vars, nr: index + 1, time: localTime(a.phoneTime), original: stem(m.fileName) }) }
              : {}),
            ...((pastedGps[id] ?? a.position) && m.kind === "photo" ? { gps: pastedGps[id] ?? a.position } : {}),
            ...(marks[id] && Object.keys(marks[id]!).length ? { marks: marks[id] } : {}),
          };
        }),
      ),
      ...(checkOutput === "folder"
        ? checkIds.map((id) => ({ mediaId: id, place: checkFolder, segments: [checkFolder], ...(marks[id] && Object.keys(marks[id]!).length ? { marks: marks[id] } : {}) }))
        : []),
    ],
    // groupName depends on names
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places, checkIds, checkOutput, checkFolder, template, fileTemplate, eventName, names, autoNames, media, assignments, operatorName, utcOffset, marks, pastedGps],
  );

  const placeActions = (g: (typeof places)[number]): MenuItem[] => {
    const others = places.filter((p) => p.id !== g.id);
    return [
      {
        label: t("desktop.place.rename"),
        onSelect: () => {
          const field = nameRefs.current.get(g.id);
          field?.focus();
          field?.select();
        },
      },
      {
        label: t("desktop.place.setPosition"),
        onSelect: () => {
          const mine = userGroupIds.get(g.id);
          setPositioning({ groupId: g.id, place: mine ? { name: mine.name, radiusMeters: mine.radiusMeters, ...(mine.position ? { position: mine.position } : {}) } : { name: groupName(g), radiusMeters: options.radiusMeters, ...(g.center ? { position: g.center } : {}) } });
        },
      },
      ...(others.length
        ? [
            {
              label: t("desktop.place.merge"),
              items: others.map((p) => ({
                label: `${String(p.seq).padStart(2, "0")} · ${groupName(p)}`,
                hint: t("count.files", { count: p.mediaIds.length }),
                onSelect: () => sendTo(g.mediaIds, p.id),
              })),
            },
          ]
        : []),
      {
        label: t("desktop.place.remove"),
        hint: g.mediaIds.length ? t("desktop.place.removeHint") : undefined,
        danger: true,
        onSelect: () => {
          sendTo(g.mediaIds, CHECK);
          const mine = userGroupIds.get(g.id);
          if (mine) setUserPlaces((list) => list.filter((p) => p !== mine));
        },
      },
    ];
  };

  const addPlace = (place: NewPlace) => {
    const id = `user-${crypto.randomUUID()}`;
    setUserPlaces((list) => [...list, { ...place, id }]);
    if (locationTargets.length && place.position) {
      const position = place.position;
      sendTo(locationTargets, id);
      setPastedGps((prev) => ({ ...prev, ...Object.fromEntries(locationTargets.map((file) => [file, position])) }));
    }
  };

  // The place's files take the position it was given (GPS written on move); a place added
  // here is updated in place, any other becomes the user's own place at that spot.
  const placePositioned = (place: NewPlace) => {
    if (!positioning || !place.position) return;
    const group = places.find((g) => g.id === positioning.groupId);
    const mine = userGroupIds.get(positioning.groupId);
    const files = group?.mediaIds ?? [];
    const position = place.position;
    if (mine) {
      setUserPlaces((list) => list.map((p) => (p === mine ? { ...p, name: place.name, position, radiusMeters: place.radiusMeters } : p)));
    } else {
      const id = `user-${crypto.randomUUID()}`;
      setUserPlaces((list) => [...list, { ...place, id }]);
      if (files.length) sendTo(files, id);
    }
    if (files.length) setPastedGps((prev) => ({ ...prev, ...Object.fromEntries(files.map((file) => [file, position])) }));
  };

  const openPlace = places.find((g) => g.id === placeId);
  const placeFiles = useMemo(() => openPlace?.mediaIds.filter((id) => {
    const file = media.get(id)!;
    return (kindFilter === "all" || file.kind === kindFilter) && (memberFilter === "all" || file.operatorId === memberFilter);
  }), [openPlace, media, kindFilter, memberFilter]);
  const clearSelection = () => {
    setSelected(new Set());
    anchorId.current = null;
  };
  const showPlace = (id: string) => {
    clearSelection();
    setKindFilter("all");
    setMemberFilter("all");
    setPlaceId(id);
    setActive(id);
    stageRef.current?.scrollTo(0, 0);
  };
  // Files in the order they appear on screen, for Shift ranges.
  const visualOrder = useMemo(() => placeFiles ?? [...checkIds, ...places.flatMap((g) => g.mediaIds)], [checkIds, places, placeFiles]);
  const viewerIds = useMemo(() => visualOrder.filter((id) => media.get(id)?.kind === "photo"), [visualOrder, media]);
  const openPhoto = (id: string) => {
    if (viewerIds.includes(id)) setViewerId(id);
  };

  /** Click: one file. Ctrl (⌘ on macOS): add or remove. Shift: a range from the last click. */
  const selectFrom = (e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }, id: string) => {
    setSelected((prev) => {
      if (e.shiftKey && anchorId.current) {
        const a = visualOrder.indexOf(anchorId.current);
        const b = visualOrder.indexOf(id);
        if (a >= 0 && b >= 0) return new Set([...(e.metaKey || e.ctrlKey ? prev : []), ...visualOrder.slice(Math.min(a, b), Math.max(a, b) + 1)]);
      }
      anchorId.current = id;
      if (e.metaKey || e.ctrlKey) {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }
      return prev.size === 1 && prev.has(id) ? new Set() : new Set([id]);
    });
  };

  const openContext = (e: { clientX: number; clientY: number; preventDefault(): void }, id: string) => {
    e.preventDefault();
    if (!selected.has(id)) {
      anchorId.current = id;
      setSelected(new Set([id]));
    }
    setContextAt({ x: e.clientX, y: e.clientY });
  };

  /** Space selects, Enter too; the menu key or Shift+F10 opens the actions. */
  const tileKeys = (e: React.KeyboardEvent<HTMLElement>, id: string) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      selectFrom({ metaKey: true, ctrlKey: true, shiftKey: e.shiftKey }, id);
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[0-5pPxXuU]$/.test(e.key)) {
      // The keys photo editors use: 0–5 stars, P pick, X reject, U clear the flag.
      e.preventDefault();
      const k = e.key.toLowerCase();
      markOne(id, (m) =>
        k === "p" ? { ...m, pick: true, reject: false } : k === "x" ? { ...m, reject: true, pick: false } : k === "u" ? { ...m, pick: false, reject: false } : { ...m, rating: Number(k) },
      );
    } else if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
      const r = e.currentTarget.getBoundingClientRect();
      openContext({ clientX: r.left + 12, clientY: r.bottom - 8, preventDefault: () => e.preventDefault() }, id);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && selected.size && !contextAt && !document.querySelector(".modal, .sheet-layer.open")) setSelected(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, contextAt]);

  const setMark = (ids: readonly string[], change: (m: Marks) => Marks) =>
    setMarks((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = change({ ...(prev[id] ?? {}) });
      return next;
    });
  // A mark set on one file from its own controls applies to the whole selection when that file is part of it.
  const markOne = (id: string, change: (m: Marks) => Marks) => setMark(selected.has(id) ? [...selected] : [id], change);
  const same = <T,>(ids: readonly string[], read: (m: Marks) => T) => {
    const values = new Set(ids.map((id) => read(marks[id] ?? {})));
    return values.size === 1 ? [...values][0] : undefined;
  };

  const selectionActions = (ids: string[]): MenuItem[] => {
    if (!ids.length) return [];
    const one = ids.length === 1 ? ids[0]! : null;
    const oneFile = one ? media.get(one)! : null;
    const selectedBodies = new Set(ids.map((id) => cameraBody(media.get(id)!.clock)));
    const oneBody = selectedBodies.size === 1 ? [...selectedBodies][0]! : null;
    const onePosition = one ? (pastedGps[one] ?? assignments.get(one)?.position) : undefined;
    const rating = same(ids, (m) => m.rating ?? 0);
    const flag = same(ids, (m) => (m.pick ? "pick" : m.reject ? "reject" : "none"));
    const label = same(ids, (m) => m.label ?? "none");
    return [
      ...(one && oneFile?.kind === "photo" ? [{ label: t("desktop.photo.open"), onSelect: () => openPhoto(one) }] : []),
      {
        label: t("desktop.mark.moveTo"),
        items: [
          ...places.map((p) => ({ label: `${String(p.seq).padStart(2, "0")} · ${groupName(p)}`, onSelect: () => sendTo(ids, p.id) })),
          { label: t("desktop.check.title"), onSelect: () => sendTo(ids, CHECK) },
        ],
      },
      {
        label: t("desktop.mark.rating"),
        items: [0, 1, 2, 3, 4, 5].map((n) => ({
          label: n ? `${"★".repeat(n)}${"☆".repeat(5 - n)}  ${t("desktop.mark.stars", { count: n })}` : t("desktop.mark.noRating"),
          checked: rating === n,
          onSelect: () => setMark(ids, (m) => ({ ...m, rating: n, reject: false })),
        })),
      },
      {
        label: t("desktop.mark.flag"),
        items: [
          { label: t("desktop.mark.pick"), checked: flag === "pick", onSelect: () => setMark(ids, (m) => ({ ...m, pick: true, reject: false })) },
          { label: t("desktop.mark.reject"), checked: flag === "reject", danger: true, onSelect: () => setMark(ids, (m) => ({ ...m, pick: false, reject: true })) },
          { label: t("desktop.mark.noFlag"), checked: flag === "none", onSelect: () => setMark(ids, (m) => ({ ...m, pick: false, reject: false })) },
        ],
      },
      {
        label: t("desktop.mark.label"),
        items: [
          ...COLOR_LABELS.map((c) => ({ label: t(`desktop.color.${c}`), checked: label === c, onSelect: () => setMark(ids, (m) => ({ ...m, label: c })) })),
          {
            label: t("desktop.mark.noLabel"),
            checked: label === "none",
            onSelect: () =>
              setMark(ids, (m) => {
                const { label: _drop, ...rest } = m;
                return rest;
              }),
          },
        ],
      },
      {
        label: t("desktop.location.menu"),
        items: [
          {
            label: t("desktop.location.copy"),
            disabled: !one,
            ...(one && placement.where.get(one) === CHECK && !onePosition ? { disabled: true, hint: t("desktop.location.none") } : {}),
            onSelect: () => {
              if (!one || !oneFile) return;
              const groupId = placement.where.get(one)!;
              setClipboard({ groupId, fileName: oneFile.fileName, ...(onePosition ? { position: onePosition } : {}) });
            },
          },
          { label: t("desktop.location.manual"), onSelect: () => setLocationTargets(ids) },
          ...(clipboard
            ? [
                {
                  label: t("desktop.location.paste", { count: ids.length }),
                  hint: t("desktop.location.pasteHint", { file: clipboard.fileName }),
                  onSelect: () => {
                    sendTo(ids, clipboard.groupId);
                    if (clipboard.position) setPastedGps((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, clipboard.position!])) }));
                  },
                },
              ]
            : []),
        ],
      },
      {
        label: t("desktop.camera.menu"),
        items: [
          ...sessionCameras.map((camera) => ({
            label: cameraName(camera.label),
            checked: ids.every((id) => cameraBody(media.get(id)!.clock) === camera.id),
            onSelect: () => assignCamera(ids, camera),
          })),
          { label: t("desktop.camera.new"), onSelect: () => { setNewCameraName(""); setCameraTargets(ids); } },
          { label: t("desktop.camera.restore"), disabled: !ids.some((id) => cameraOverrides.has(id)), onSelect: () => assignCamera(ids) },
          ...(oneBody ? [{ label: `${t("desktop.camera.rename")}…`, onSelect: () => setRenaming(oneBody) }] : []),
          ...(one ? [{ label: `${t("desktop.camera.fixTime")}…`, hint: t("desktop.camera.fixTimeHint"), onSelect: () => setFixingTime(one) }] : []),
          ...(oneBody && clockFix[oneBody] !== undefined
            ? [{ label: t("desktop.camera.unfix"), onSelect: () => setClockFix(({ [oneBody]: _drop, ...rest }) => rest) }]
            : []),
        ],
      },
      ...(one ? [{ label: t("desktop.check.reveal"), onSelect: () => void window.shooty.revealMedia(one) }] : []),
      { label: t("desktop.select.clear"), onSelect: () => setSelected(new Set()) },
    ];
  };
  const selectedIds = visualOrder.filter((id) => selected.has(id));

  // Drag and drop: files (the whole selection, if the dragged one is in it) onto a place in
  // the rail, or onto "To check".
  const DRAG_TYPE = "application/x-shooty-files";
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const startDrag = (e: React.DragEvent<HTMLElement>, id: string) => {
    const ids = selected.has(id) ? [...selected] : [id];
    e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(ids));
    e.dataTransfer.effectAllowed = "move";
    // A small label under the pointer: how many files go.
    const tag = document.createElement("div");
    tag.className = "drag-tag label";
    tag.textContent = t("count.files", { count: ids.length });
    document.body.append(tag);
    e.dataTransfer.setDragImage(tag, -12, -12);
    window.setTimeout(() => tag.remove(), 0);
  };
  const dropOn = (target: string) => ({
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dropTarget !== target) setDropTarget(target);
    },
    onDragLeave: () => setDropTarget((current) => (current === target ? null : current)),
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      const raw = e.dataTransfer.getData(DRAG_TYPE);
      setDropTarget(null);
      if (!raw) return;
      e.preventDefault();
      const ids = (JSON.parse(raw) as string[]).filter((id) => media.has(id));
      if (!ids.length) return;
      sendTo(ids, target);
      setSelected(new Set());
    },
  });

  /** Send files somewhere: a place id, or CHECK. */
  const sendTo = (ids: readonly string[], target: string) => setOverrides((prev) => Object.fromEntries([...Object.entries(prev), ...ids.map((id) => [id, target])]));

  const folderPreview = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of moves) {
      const key = m.segments.join(" / ");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()];
  }, [moves]);

  // One row per camera body. Its photos and clips can keep separate clocks (and syncs) inside,
  // but people think in cameras, not clocks.
  const cameras = useMemo(() => {
    const byBody = new Map<
      string,
      {
        clock: string;
        label: string;
        kinds: Set<ScannedMedia["kind"]>;
        count: number;
        operators: Set<string>;
        clocks: Map<string, ScannedMedia["timeBasis"]>;
        untrusted?: boolean;
      }
    >();
    for (const m of scan.media) {
      const key = cameraBody(m.clock);
      const entry = byBody.get(key) ?? { clock: key, label: m.cameraLabel, kinds: new Set(), count: 0, operators: new Set<string>(), clocks: new Map(), untrusted: false };
      entry.count++;
      entry.kinds.add(m.kind);
      entry.operators.add(operatorName.get(m.operatorId) ?? "");
      entry.clocks.set(m.clock, m.timeBasis);
      if (!m.trustedClock) entry.untrusted = true;
      byBody.set(key, entry);
    }
    return [...byBody.values()].map((c) => {
      // Synced only when every clock of the body is; the offset shown is the first sync found.
      let drift: number | null = null;
      let synced = true;
      for (const [clock, basis] of c.clocks) {
        const sync = scan.syncs.find((s) => s.clock === clock);
        if (!sync) synced = false;
        else drift ??= (basis === "utc" ? sync.cameraTime : sync.cameraTime - utcOffset * 60_000) - sync.phoneTime;
      }
      const fixed = clockFix[c.clock];
      if (fixed !== undefined) return { ...c, kind: c.kinds.has("photo") ? ("photo" as const) : ("video" as const), drift: fixed, phone: !c.untrusted, fixed: true };
      return { ...c, kind: c.kinds.has("photo") ? ("photo" as const) : ("video" as const), drift: synced ? drift : null, phone: !c.untrusted, fixed: false };
    });
  }, [scan, utcOffset, operatorName, clockFix]);

  /** How fast a camera's clock is now (ms), from its sync photos; 0 when it has none. */
  const currentDrift = (body: string) => cameras.find((c) => c.clock === body)?.drift ?? 0;

  const warnings = [
    ...plan.warnings.map((w) =>
      describeWarning(
        w,
        { t, locale },
        {
          operator: (id) => operatorName.get(id) ?? t("desktop.operator.default", { n: 1 }),
          clock: (key) => cameraName(scan.media.find((m) => m.clock === key)?.cameraLabel),
        },
      ),
    ),
  ];

  const templates = [
    ...new Set([
      template,
      ...(defaults?.folderTemplate ? [defaults.folderTemplate] : []),
      "{seq} - {place}",
      "{date}/{seq} - {place}",
      "{seq} - {place}/{operator}",
      "{date}/{seq} - {place}/{operator}",
    ]),
  ];
  const fileTemplates = [...new Set([KEEP_FILE_NAMES, fileTemplate, ...(defaults?.fileNameTemplate ? [defaults.fileNameTemplate] : []), "{date}_{place}_{nr:4}", "{date}_{seq}-{nr:3}", "{date}_{original}"])];
  // The first file's new name, as an example of each choice.
  const firstMove = moves.find((m) => m.segments.length && "mediaId" in m);
  const fileSample = (tpl: string) => {
    if (!firstMove) return "";
    const m = media.get(firstMove.mediaId)!;
    const g = places.find((p) => p.mediaIds.includes(m.id));
    const a = assignments.get(m.id)!;
    const ext = m.fileName.slice(stem(m.fileName).length);
    if (tpl === KEEP_FILE_NAMES || !g) return m.fileName;
    return `${renderFileName(tpl, { seq: g.seq, place: groupName(g), date: formatLocalDate(a.phoneTime, utcOffset), operator: operatorName.get(m.operatorId), camera: cameraName(m.cameraLabel), event: eventName, nr: g.mediaIds.indexOf(m.id) + 1, time: localTime(a.phoneTime), original: stem(m.fileName) })}${ext}`;
  };
  const sample = places[0] ?? plan.groups[0];
  // An empty place the user just added has no time yet: date the example from the first file instead.
  const sampleTime = sample && Number.isFinite(sample.firstTime) ? sample.firstTime : (plan.assignments[0]?.phoneTime ?? Date.now());
  const sampleLabel = (tpl: string) =>
    sample
      ? renderPathTemplate(tpl, {
          seq: sample.seq,
          place: groupName(sample),
          date: formatLocalDate(sampleTime, utcOffset),
          operator: operators[0] ? operatorName.get(operators[0].id) : undefined,
          camera: "",
        }).join(" / ")
      : tpl;

  const changeDestination = async () => {
    const picked = await window.shooty.pickDestination();
    if (picked) setDestination(picked);
  };

  const apply = () => {
    setConfirming(false);
    onApply({ destination, folder, writeGps, moves }, places.length);
  };
  const finalPath = folder.trim() ? joinPath(destination, folder.trim()) : destination;

  const fmt = new Intl.NumberFormat(intlLocale);
  const total = useCountUp(scan.media.length);
  // The tiles each place shows right now, to report how many previews are still on their way.
  // Only the first two rows of each place: they load right away. Tiles opened with "+N files"
  // load as they scroll into view, so they'd keep this from ever finishing.
  const shownIds = places.flatMap((g) => g.mediaIds.slice(0, g.mediaIds.length > PREVIEW + 1 ? PREVIEW : PREVIEW + 1));
  const shownReady = shownIds.filter((id) => ready.has(id)).length;
  const sessionName = sessionLabel(scan.media, t);
  const shooters = operators.filter((o) => o.folders.length).length;
  const span = plan.groups.length
    ? formatTimeRange(Math.min(...plan.groups.map((g) => g.firstTime)), Math.max(...plan.groups.map((g) => g.lastTime)), intlLocale, utcOffset)
    : "";

  if (scan.media.length === 0) {
    return (
      <div className="empty">
        <Reveal as="h1" className="display" text={t("desktop.review.empty")} />
        <TextAction onClick={onBack}>‹ {t("desktop.back")}</TextAction>
      </div>
    );
  }

  const jumpTo = (id: string) => {
    setActive(id);
    if (openPlace) clearSelection();
    setPlaceId(null);
    requestAnimationFrame(() => sectionRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const renderTile = (m: ScannedMedia, i: number, base: number) => {
    const a = assignments.get(m.id)!;
    const tip = [
      m.fileName,
      cameraName(m.cameraLabel),
      clipLogs[m.id] ? t("desktop.review.logPreview", { profile: LOG_LABEL[clipLogs[m.id]!] }) : "",
      describeReason(a.reason, { t, locale }),
      a.positionSource === "file" ? t("desktop.review.fileGps") : "",
      m.timeSource === "file" ? t("desktop.fileTime") : "",
    ]
      .filter(Boolean)
      .join("\n");
    return (
      <figure
        key={m.id}
        className={`tile ${m.kind} ${i >= 0 && i < PREVIEW + 1 ? "in" : ""} ${ready.has(m.id) ? "" : "loading"} ${selected.has(m.id) ? "sel" : ""} ${labelClass(marks[m.id])}`}
        aria-busy={!ready.has(m.id)}
        role="button"
        tabIndex={0}
        aria-pressed={selected.has(m.id)}
        aria-label={m.fileName}
        style={i >= 0 && i < PREVIEW + 1 ? { ["--d" as string]: `${base + 120 + i * 35}ms` } : undefined}
        title={tip}
        onClick={(e) => selectFrom(e, m.id)}
        onDoubleClick={(e) => {
          if (m.kind === "photo" && !(e.target as HTMLElement).closest("button")) openPhoto(m.id);
        }}
        onContextMenu={(e) => openContext(e, m.id)}
        draggable
        onDragStart={(e) => startDrag(e, m.id)}
        onDragEnd={() => setDropTarget(null)}
        onKeyDown={(e) => tileKeys(e, m.id)}
      >
        {m.kind === "photo" && (
          <IconButton
            className="photo-open"
            icon="expand"
            label={`${t("desktop.photo.open")}: ${m.fileName}`}
            onClick={(e) => {
              e.stopPropagation();
              openPhoto(m.id);
            }}
          />
        )}
        <span className="placeholder" aria-hidden="true">
          <Icon name={m.kind === "video" ? "film" : "camera"} size={20} />
          <span className="meta">{t("desktop.preview.none")}</span>
        </span>
        <img
          src={window.shooty.thumbnailUrl(m.id)}
          loading={i >= 0 && i < PREVIEW + 1 ? "eager" : "lazy"}
          decoding="async"
          alt=""
          width={320}
          height={213}
          onError={(e) => {
            e.currentTarget.classList.add("broken");
            markReady(m.id);
          }}
          onLoad={() => {
            markReady(m.id);
            if (m.kind === "video")
              void window.shooty.clipInfo(m.id).then(({ log }) => {
                if (log) setClipLogs((prev) => ({ ...prev, [m.id]: log }));
              });
          }}
        />
        {m.kind === "video" && (m.durationSec !== undefined || clipLogs[m.id]) && (
          <span className="label badge num">
            {[m.durationSec !== undefined ? `▶ ${formatDuration(m.durationSec)}` : "", clipLogs[m.id] ? LOG_LABEL[clipLogs[m.id]!] : ""].filter(Boolean).join(" · ")}
          </span>
        )}
        {m.kind === "video" && m.durationSec !== undefined && m.durationSec > 1 && ready.has(m.id) && <ClipScrub id={m.id} duration={m.durationSec} />}
        <span className="tint" aria-hidden="true" />
        <MarkControls marks={marks[m.id]} onChange={(change) => markOne(m.id, change)} />
        <span className="box" aria-hidden="true" />
        <figcaption className="label">{m.fileName}</figcaption>
      </figure>
    );
  };

  return (
    <div className="review">
      <aside className="rail" aria-label={t("desktop.review.places")}>
        <TextAction className="back" onClick={onBack}>
          ‹ {t("desktop.back")}
        </TextAction>
        <div className="event">
          <span className="label">{event ? t("desktop.event") : t("desktop.session")}</span>
          {/* The session's name: also the new folder's name. Editable here or in the panel. */}
          <textarea
            className="session-title display"
            rows={1}
            value={folder}
            placeholder={event?.name ?? sessionName}
            name="session-title"
            aria-label={t("desktop.session.rename")}
            title={t("desktop.session.rename")}
            autoComplete="off"
            spellCheck={false}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            onChange={(e) => setFolder(e.target.value.replace(/\s*\n\s*/g, " "))}
          />
        </div>

        <section className="block rise" style={{ ["--d" as string]: "200ms" }}>
          <div className="block-head">
            <h3 className="label">{t("desktop.review.places")}</h3>
            <TextAction onClick={() => setAdding(true)}>+ {t("desktop.place.add")}</TextAction>
          </div>
          <ol className="rows">
            {(checkIds.length > 0 || scan.errors.length > 0) && (
              <li>
                <button className={`check-row ${active === CHECK ? "current" : ""} ${dropTarget === CHECK ? "drop" : ""}`} onClick={() => jumpTo(CHECK)} {...dropOn(CHECK)}>
                  <span className="label num idx">00</span>
                  <span className="name">{t("desktop.check.title")}</span>
                  <span className="label num">{fmt.format(checkIds.length + scan.errors.length)}</span>
                </button>
              </li>
            )}
            {places.map((g) => (
              <li key={g.id}>
                <button className={`${active === g.id ? "current" : ""} ${dropTarget === g.id ? "drop" : ""}`} onClick={() => jumpTo(g.id)} {...dropOn(g.id)}>
                  <span className="label num idx">{String(g.seq).padStart(2, "0")}</span>
                  <span className="name">{groupName(g)}</span>
                  <span className="label num">{fmt.format(g.mediaIds.length)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="block rise" style={{ ["--d" as string]: "300ms" }}>
          <h3 className="label">{t("desktop.cameras")}</h3>
          <ul className="clocks">
            {cameras.map((c) => {
              const who = [...c.operators].filter(Boolean).join(", ");
              return (
                <li key={c.clock} className={c.drift === null && !c.phone ? "warn" : ""}>
                  <div className="model">
                    <span className="model-name">{cameraName(c.label)}</span>
                    {c.kind === "video" && <Icon name="film" size={12} />}
                    <span className="label num count">{fmt.format(c.count)}</span>
                  </div>
                  <div className="status" title={c.drift === null ? t("desktop.sync.missing") : undefined}>
                    <span className="tick" aria-hidden="true" />
                    <span className="meta num">
                      {c.phone && c.drift === null
                        ? t("desktop.sync.short.phone")
                        : c.drift === null
                        ? t("desktop.sync.short.missing")
                        : c.fixed
                          ? t("desktop.sync.short.fixed", { offset: formatOffset(c.drift) })
                          : Math.abs(c.drift) < 1500
                            ? t("desktop.sync.short.exact")
                            : t("desktop.sync.short.ok", { offset: formatOffset(c.drift) })}
                      {shooters > 1 && who ? ` · ${who}` : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </aside>

      <main className="stage" ref={stageRef}>
        {openPlace && placeFiles ? (
          <section className="place-detail">
            <TextAction onClick={() => jumpTo(openPlace.id)}>‹ {t("desktop.menu.back")}</TextAction>
            <h2 className="display">{groupName(openPlace)}</h2>
            <div className="place-filters">
              <Select value={kindFilter} label={t("desktop.place.fileKind")} options={[
                { value: "all", label: t("desktop.place.allFiles") },
                { value: "photo", label: t("desktop.place.photos") },
                { value: "video", label: t("desktop.place.clips") },
              ]} onChange={(kind) => { clearSelection(); setKindFilter(kind); }} />
              {multi && <Select value={memberFilter} label={t("desktop.place.member")} options={[
                { value: "all", label: t("desktop.place.allMembers") },
                ...operators.filter((o) => o.folders.length).map((o) => ({ value: o.id, label: operatorName.get(o.id)! })),
              ]} onChange={(member) => { clearSelection(); setMemberFilter(member); }} />}
              <span className="label num">{t("count.files", { count: placeFiles.length })}</span>
            </div>
            <PlaceGrid key={JSON.stringify([openPlace.id, kindFilter, memberFilter])} ids={placeFiles} label={groupName(openPlace)} renderTile={(id) => renderTile(media.get(id)!, -1, 0)} />
          </section>
        ) : <>
        <div className="hero">
          <div className="display big num" aria-label={t("count.files", { count: scan.media.length })}>
            {fmt.format(total)}
          </div>
          <div className="side rise" style={{ ["--d" as string]: "200ms" }}>
            <span className="label unit">{t("desktop.review.unit", { count: scan.media.length })}</span>
            <span className="meta">
              {t("desktop.review.inPlaces", { places: t("count.places", { count: places.filter((p) => p.mediaIds.length).length }) })}
              {shooters > 1 ? ` · ${t("desktop.shooters", { count: shooters })}` : ""}
            </span>
            {span && <span className="label num">{span}</span>}
            {shownIds.length > 0 && shownReady < shownIds.length && (
              <div className="previews-progress" role="status" aria-live="polite">
                <ProgressLine value={shownReady / shownIds.length} />
                <span className="meta num">
                  {t(paused ? "desktop.review.paused" : "desktop.review.previews", { done: shownReady, total: shownIds.length })}
                </span>
                <TextAction className="pause" aria-pressed={paused} onClick={togglePaused}>
                  {paused ? t("desktop.review.resume") : t("desktop.review.pause")}
                </TextAction>
              </div>
            )}
          </div>
        </div>

        {warnings.length > 0 && (
          <ul className="notices rise" style={{ ["--d" as string]: "320ms" }} role="status">
            {warnings.map((w) => (
              <li key={w}>
                <span className="rec" aria-hidden="true" />
                {w}
              </li>
            ))}
          </ul>
        )}

        {(checkIds.length > 0 || scan.errors.length > 0) && (
          <CheckSection
            onDrag={startDrag}
            ids={checkIds}
            errors={scan.errors}
            why={placement.why}
            media={media}
            assignments={assignments}
            places={places}
            placeName={groupName}
            filter={checkFilter}
            onFilter={setCheckFilter}
            showAll={checkShowAll}
            onShowAll={() => setCheckShowAll(true)}
            output={checkOutput}
            folderName={checkFolder}
            utcOffset={utcOffset}
            onSend={sendTo}
            selected={selected}
            marks={marks}
            onMark={markOne}
            onSelect={selectFrom}
            onContext={openContext}
            onKeys={tileKeys}
            onOpen={openPhoto}
            onSetTime={setSettingTime}
            sectionRef={(el) => {
              if (el) sectionRefs.current.set(CHECK, el);
            }}
          />
        )}

        {places.map((g, gi) => {
          const items = g.mediaIds.map((id) => media.get(id)!);
          const photos = items.filter((m) => m.kind === "photo").length;
          const videos = items.length - photos;
          const shown = items.slice(0, items.length > PREVIEW + 1 ? PREVIEW : PREVIEW + 1);
          const hidden = items.length - shown.length;
          const base = 360 + gi * 140;
          return (
            <section
              key={g.id}
              className="group"
              ref={(el) => {
                if (el) sectionRefs.current.set(g.id, el);
              }}
            >
              <header className="ghead">
                <div className="gtitle">
                  <span className="label idx num rise" style={{ ["--d" as string]: `${base}ms` }}>
                    {String(g.seq).padStart(2, "0")}
                  </span>
                  <textarea
                    ref={(el) => {
                      if (el) nameRefs.current.set(g.id, el);
                    }}
                    className="gname display rise"
                    style={{ ["--d" as string]: `${base}ms` }}
                    rows={1}
                    value={names[g.id] ?? autoNames[g.id] ?? g.name}
                    title={t("desktop.review.rename")}
                    aria-label={t("desktop.review.rename")}
                    name={`place-${g.seq}`}
                    autoComplete="off"
                    spellCheck={false}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onChange={(e) => setNames({ ...names, [g.id]: e.target.value.replace(/\s*\n\s*/g, " ") })}
                  />
                </div>
                <div className="gmeta rise" style={{ ["--d" as string]: `${base + 80}ms` }}>
                  <div className="gmeta-top">
                    <span className={`label kind kind-${g.kind}`}>{userGroupIds.has(g.id) ? t("desktop.kind.added") : t(KIND_LABEL[g.kind])}</span>
                    <Menu
                      className="icon-btn place-menu"
                      label={`${t("desktop.place.menu")}: ${groupName(g)}`}
                      backLabel={t("desktop.menu.back")}
                      trigger={<span aria-hidden="true">⋯</span>}
                      items={placeActions(g)}
                    />
                  </div>
                  <span className="label num">
                    {[photos ? t("count.photos", { count: photos }) : "", videos ? t("count.videos", { count: videos }) : ""].filter(Boolean).join(" · ")}
                    {Number.isFinite(g.firstTime) && ` · ${formatTimeRange(g.firstTime, g.lastTime, intlLocale, utcOffset)}`}
                  </span>
                </div>
              </header>
              {items.length === 0 && <p className="meta empty-place">{t("desktop.place.empty")}</p>}
              <div className="tiles">
                {shown.map((m, i) => renderTile(m, i, base))}
                {hidden > 0 && (
                  <button
                    className="tile more in"
                    style={{ ["--d" as string]: `${base + 120 + PREVIEW * 35}ms` }}
                    onClick={() => showPlace(g.id)}
                  >
                    <span className="label num">{t("desktop.review.moreTile", { count: hidden })}</span>
                  </button>
                )}
              </div>
            </section>
          );
        })}

        </>}

        {selectedIds.length > 0 && (
          <div className="selbar" role="region" aria-label={t("desktop.select.menu")}>
            <span className="count display num">{t("desktop.select.count", { count: selectedIds.length })}</span>
            <Menu className="typed" label={t("desktop.select.actions")} backLabel={t("desktop.menu.back")} trigger={<>{t("desktop.select.actions")} ›</>} items={selectionActions(selectedIds)} />
            <span className="meta selbar-hint">{t("desktop.select.hint", keys)}</span>
            <TextAction className="clear" onClick={() => setSelected(new Set())}>
              {t("desktop.select.clear")}
            </TextAction>
          </div>
        )}
        <ContextMenu at={contextAt} items={selectionActions(selectedIds)} label={t("desktop.select.menu")} backLabel={t("desktop.menu.back")} onClose={() => setContextAt(null)} />
        {viewerId && viewerIds.includes(viewerId) && (
          <PhotoViewer
            item={media.get(viewerId)!}
            ids={viewerIds}
            files={media}
            index={viewerIds.indexOf(viewerId)}
            currentPlaceId={placement.where.get(viewerId)}
            places={places.map((place) => ({ id: place.id, name: groupName(place) }))}
            shooter={operatorName.get(media.get(viewerId)!.operatorId)}
            captureTime={assignments.get(viewerId)?.phoneTime ?? media.get(viewerId)!.captureTime}
            utcOffset={utcOffset}
            onClose={() => setViewerId(null)}
            onNavigate={setViewerId}
            onMove={(target) => {
              sendTo([viewerId], target);
              setViewerId(null);
            }}
          />
        )}
      </main>

      <aside className="panel" aria-label={t("desktop.output")}>
        <div className="panel-scroll">
          <section className="rise" style={{ ["--d" as string]: "160ms" }}>
            <h3 className="label">{t("desktop.options")}</h3>
            <div className="field">
              <div className="field-head">
                <span>{t("desktop.options.radius")}</span>
                <span className="value num">{fmt.format(options.radiusMeters)} m</span>
              </div>
              <Slider
                label={t("desktop.options.radius")}
                min={50}
                max={1000}
                step={25}
                value={options.radiusMeters}
                minLabel="50 m"
                maxLabel="1 km"
                onChange={(radiusMeters) => setOptions({ ...options, radiusMeters })}
              />
            </div>
            <div className="field">
              <div className="field-head">
                <span>{t("desktop.options.dwell")}</span>
                <span className="value num">{Math.round(options.minDwellMs / 60_000)} min</span>
              </div>
              <Slider
                label={t("desktop.options.dwell")}
                min={1}
                max={30}
                step={1}
                value={Math.round(options.minDwellMs / 60_000)}
                minLabel="1 min"
                maxLabel="30 min"
                onChange={(minutes) => setOptions({ ...options, minDwellMs: minutes * 60_000 })}
              />
            </div>
            <div className="field">
              <div className="field-head">
                <span>{t("desktop.options.transit")}</span>
              </div>
              <Segmented
                label={t("desktop.options.transit")}
                value={options.transit}
                onChange={(transit) => setOptions({ ...options, transit })}
                options={[
                  { value: "nearest-in-time", label: t("desktop.options.transit.nearest") },
                  { value: "unknown", label: t("desktop.options.transit.unknown") },
                ]}
              />
            </div>
          </section>

          <section className="rise" style={{ ["--d" as string]: "240ms" }}>
            <h3 className="label">{t("desktop.output")}</h3>
            <div className="field">
              <div className="field-head">
                <span>{t("desktop.output.destination")}</span>
              </div>
              <div className="path-row">
                <span className="path-text" title={destination}>
                  {shortPath(destination)}
                </span>
                <TextAction onClick={() => void changeDestination()}>{t("desktop.output.change")} ›</TextAction>
              </div>
            </div>
            <div className="field">
              <label className="field-head" htmlFor="session-folder">
                <span>{t("desktop.output.folder")}</span>
              </label>
              <input
                id="session-folder"
                className="text-input"
                name="session-folder"
                autoComplete="off"
                spellCheck={false}
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
              />
              <small className="meta field-hint">{t("desktop.output.folderHint")}</small>
            </div>
            <div className="field">
              <div className="field-head">
                <span>{t("desktop.output.layout")}</span>
              </div>
              <Select
                label={t("desktop.output.layout")}
                value={template}
                onChange={setTemplate}
                options={templates.map((tpl) => ({ value: tpl, label: tpl.replace(/\{(\w+)(?::\d+)?\}/g, (_, k: string) => TOKEN_LABEL[k]?.(t) ?? k).replace(/\//g, " / "), hint: sampleLabel(tpl) }))}
              />
            </div>
            <div className="field">
              <div className="field-head">
                <span>{t("desktop.output.fileNames")}</span>
              </div>
              <Select
                label={t("desktop.output.fileNames")}
                value={fileTemplate}
                onChange={setFileTemplate}
                options={fileTemplates.map((tpl) => ({
                  value: tpl,
                  label: tpl === KEEP_FILE_NAMES ? t("desktop.output.keepNames") : tpl.replace(/\{(\w+)(?::\d+)?\}/g, (_, k: string) => TOKEN_LABEL[k]?.(t) ?? k),
                  hint: fileSample(tpl),
                }))}
              />
            </div>
            {(checkIds.length > 0) && (
              <div className="field">
                <div className="field-head">
                  <span>{t("desktop.output.check")}</span>
                </div>
                <Segmented<"stay" | "folder">
                  label={t("desktop.output.check")}
                  value={checkOutput}
                  onChange={setCheckOutput}
                  options={[
                    { value: "stay", label: t("desktop.output.check.stay") },
                    { value: "folder", label: t("desktop.output.check.folder", { folder: checkFolder }) },
                  ]}
                />
              </div>
            )}
            <div className="switch-row">
              <div>
                {t("desktop.output.gps")}
                <small>{t("desktop.output.gpsHint")}</small>
              </div>
              <Toggle checked={writeGps} onChange={setWriteGps} label={t("desktop.output.gps")} />
            </div>
          </section>

          {/* Only when something will move: an empty heading says nothing. */}
          {folderPreview.length > 0 && (
          <section className="rise" style={{ ["--d" as string]: "320ms" }}>
            <h3 className="label">{t("desktop.output.preview")}</h3>
            <ul className="tree">
              {folderPreview.slice(0, 14).map(([path, count]) => (
                <li key={path}>
                  <span className="path-text">{path}</span>
                  <span className="label num">{fmt.format(count)}</span>
                </li>
              ))}
              {folderPreview.length > 14 && <li className="label">…</li>}
            </ul>
          </section>
          )}
        </div>

        <div className="cta-wrap rise" style={{ ["--d" as string]: "400ms" }}>
          <Button variant="primary" className="wide" disabled={!destination || moves.length === 0} onClick={() => setConfirming(true)}>
            {moves.length ? t("desktop.apply", { count: moves.length }) : t("desktop.apply.none")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
          <span className="meta note">{t("desktop.apply.note")}</span>
        </div>
      </aside>

      {renaming && (
        <CameraNameDialog
          title={t("desktop.camera.rename")}
          initial={sessionCameras.find((c) => c.id === renaming)?.label ?? ""}
          submit={t("desktop.camera.renameApply")}
          onClose={() => setRenaming(null)}
          onSave={(name) => setCameraNames((prev) => ({ ...prev, [renaming]: name }))}
        />
      )}
      {settingTime && (
        <FixTimeDialog
          forFile
          fileName={media.get(settingTime)!.fileName}
          shownTime={assignments.get(settingTime)!.phoneTime}
          utcOffset={utcOffset}
          onClose={() => setSettingTime(null)}
          onFix={(delta) => setTimeFix((prev) => ({ ...prev, [settingTime]: (prev[settingTime] ?? 0) + delta }))}
        />
      )}
      {fixingTime && (
        <FixTimeDialog
          fileName={media.get(fixingTime)!.fileName}
          shownTime={assignments.get(fixingTime)!.phoneTime}
          utcOffset={utcOffset}
          onClose={() => setFixingTime(null)}
          onFix={(delta) => {
            const body = cameraBody(media.get(fixingTime)!.clock);
            setClockFix((prev) => ({ ...prev, [body]: (prev[body] ?? currentDrift(body)) + delta }));
          }}
        />
      )}
      <AddPlace
        locating
        open={positioning !== null}
        initial={positioning?.place}
        onClose={() => setPositioning(null)}
        onAdd={placePositioned}
        defaultRadius={options.radiusMeters}
      />
      <AddPlace locating={locationTargets.length > 0} open={adding || locationTargets.length > 0} onClose={() => { setAdding(false); setLocationTargets([]); }} onAdd={addPlace} defaultRadius={options.radiusMeters} />

      <Modal open={cameraTargets.length > 0} onClose={() => setCameraTargets([])} labelledBy="new-camera-title">
        <form className="add-place" onSubmit={(event) => {
          event.preventDefault();
          const label = newCameraName.trim();
          if (!label) return;
          const camera = { id: `manual-${crypto.randomUUID()}`, label };
          setAddedCameras((list) => [...list, camera]);
          assignCamera(cameraTargets, camera);
          setCameraTargets([]);
        }}>
          <h2 className="display" id="new-camera-title">{t("desktop.camera.new")}</h2>
          <label className="field">
            <span className="field-head">{t("desktop.camera.name")}</span>
            <input className="text-input" data-autofocus value={newCameraName} onChange={(e) => setNewCameraName(e.target.value)} />
          </label>
          <div className="modal-actions">
            <TextAction onClick={() => setCameraTargets([])}>{t("desktop.cancel")}</TextAction>
            <Button type="submit" variant="primary" disabled={!newCameraName.trim()}>{t("desktop.camera.assign")}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={confirming} onClose={() => setConfirming(false)} labelledBy="confirm-title">
        <h2 id="confirm-title" className="display">
          {t("desktop.confirm.title")}
        </h2>
        <p>{t("desktop.confirm.body", { destination: finalPath })}</p>
        <div className="modal-actions">
          <TextAction onClick={() => setConfirming(false)}>{t("desktop.cancel")}</TextAction>
          <Button variant="primary" data-autofocus onClick={apply}>
            {t("desktop.confirm.go")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        </div>
      </Modal>
    </div>
  );
}

/** "Ședință foto" for photos only, "Filmare" for clips only, "Sesiune" for both. */
function sessionLabel(media: ScannedMedia[], t: (key: MessageKey) => string): string {
  const photos = media.some((m) => m.kind === "photo");
  const videos = media.some((m) => m.kind === "video");
  return t(photos && videos ? "desktop.session.mixed" : videos ? "desktop.session.videos" : "desktop.session.photos");
}

const separator = (path: string) => (path.includes("\\") && !path.includes("/") ? "\\" : "/");

/** The folder that holds `path`; a drive root stays a drive root. */
function parentFolder(path: string): string {
  const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  if (cut <= 0) return path;
  const parent = path.slice(0, cut);
  return /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent;
}

function joinPath(folder: string, name: string): string {
  const sep = separator(folder);
  return folder.endsWith(sep) ? `${folder}${name}` : `${folder}${sep}${name}`;
}

const LOG_LABEL: Record<NonNullable<ScannedMedia["log"]>, string> = { "canon-log3": "C-Log3", "apple-log": "Apple Log" };

/** 0:42, 12:05, 1:02:10 */
const SCRUB_FRAMES = 10;

/**
 * Hovering a clip runs through it: the pointer's position picks one of ten frames across the
 * clip, with its time. Frames are made the first time a clip is hovered, then kept.
 */
function ClipScrub({ id, duration }: { id: string; duration: number }) {
  const [frame, setFrame] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set());
  const warmed = useRef(false);
  const warm = () => {
    if (warmed.current) return;
    warmed.current = true;
    for (let i = 0; i < SCRUB_FRAMES; i++) {
      const img = new Image();
      img.onload = () => setLoaded((prev) => new Set(prev).add(i));
      img.src = window.shooty.scrubFrameUrl(id, i);
    }
  };
  return (
    <span
      className="scrub"
      aria-hidden="true"
      onMouseEnter={warm}
      onMouseMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        setFrame(Math.min(SCRUB_FRAMES - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * SCRUB_FRAMES))));
      }}
      onMouseLeave={() => setFrame(null)}
    >
      {frame !== null && loaded.has(frame) && <img src={window.shooty.scrubFrameUrl(id, frame)} alt="" />}
      {frame !== null && (
        <>
          <span className="scrub-time label num">{loaded.has(frame) ? formatDuration((duration * (frame + 0.5)) / SCRUB_FRAMES) : "…"}</span>
          <span className="scrub-bar" style={{ width: `${((frame + 1) / SCRUB_FRAMES) * 100}%` }} />
        </>
      )}
    </span>
  );
}

function formatDuration(sec: number): string {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/** Stars, flag and colour on a tile (or inline in a row). */
/**
 * Stars and flags on a file. What's set is always shown; on hover (and on selected files) the
 * empty ones appear next to it, ready to click: a star sets the rating (the same star again
 * clears it), the flag picks, the struck flag rejects.
 */
function MarkControls({ marks, onChange, inline = false }: { marks: Marks | undefined; onChange(change: (m: Marks) => Marks): void; inline?: boolean }) {
  const { t } = useI18n();
  const rating = marks?.rating ?? 0;
  const set = rating > 0 || marks?.pick || marks?.reject;
  // Only the marks themselves keep the click; around them, a click still selects the file.
  const act = (change: (m: Marks) => Marks) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(change);
  };
  return (
    <span className={`marks ${inline ? "inline" : "overlay"} ${set ? "set" : ""}`}>
      <span className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            tabIndex={-1}
            className={`mark star ${n <= rating ? "on" : ""}`}
            aria-label={t("desktop.mark.stars", { count: n })}
            aria-pressed={n === rating}
            title={t("desktop.mark.stars", { count: n })}
            onClick={act((m) => ({ ...m, rating: m.rating === n ? 0 : n }))}
          >
            <Icon name="star" size={13} />
          </button>
        ))}
      </span>
      <button
        type="button"
        tabIndex={-1}
        className={`mark pick ${marks?.pick ? "on" : ""}`}
        aria-label={t("desktop.mark.pick")}
        aria-pressed={!!marks?.pick}
        title={`${t("desktop.mark.pick")} (P)`}
        onClick={act((m) => ({ ...m, pick: !m.pick, reject: false }))}
      >
        <Icon name="flag" size={14} />
      </button>
      <button
        type="button"
        tabIndex={-1}
        className={`mark reject ${marks?.reject ? "on" : ""}`}
        aria-label={t("desktop.mark.reject")}
        aria-pressed={!!marks?.reject}
        title={`${t("desktop.mark.reject")} (X)`}
        onClick={act((m) => ({ ...m, reject: !m.reject, pick: false }))}
      >
        <Icon name="flag-off" size={14} />
      </button>
    </span>
  );
}

/** The colour label as a class: the row or tile takes a gradient of it from the right edge. */
const labelClass = (marks: Marks | undefined) => (marks?.label ? `labeled label-${marks.label.toLowerCase()}` : "");

/** Where files wait for a decision; never a real place id. */
const CHECK = "__check__";

type CheckReason = "location" | "time" | "manual" | "unreadable";

/** Rows shown before "Show all": enough to act on, few enough to stay fast. */
const CHECK_PAGE = 40;

/**
 * "To check": files Shooty won't place on a guess, and files it couldn't read. Each row says
 * why, and offers the one action that fixes it.
 */
function CheckSection({
  ids,
  errors,
  why,
  media,
  assignments,
  places,
  placeName,
  filter,
  onFilter,
  showAll,
  onShowAll,
  output,
  folderName,
  utcOffset,
  onSend,
  selected,
  marks,
  onMark,
  onSelect,
  onContext,
  onDrag,
  onKeys,
  onOpen,
  onSetTime,
  sectionRef,
}: {
  ids: string[];
  errors: ScanResult["errors"];
  why: ReadonlyMap<string, CheckReason>;
  media: ReadonlyMap<string, ScannedMedia>;
  assignments: ReadonlyMap<string, Plan["assignments"][number]>;
  places: ReadonlyArray<PlanGroup>;
  placeName(g: PlanGroup): string;
  filter: CheckReason | "all";
  onFilter(reason: CheckReason | "all"): void;
  showAll: boolean;
  onShowAll(): void;
  output: "stay" | "folder";
  folderName: string;
  utcOffset: number;
  onSend(ids: readonly string[], target: string): void;
  /** "Set the time ›" on a file whose time was only the file's date. */
  onSetTime(id: string): void;
  selected: ReadonlySet<string>;
  marks: Record<string, Marks>;
  onMark(id: string, change: (m: Marks) => Marks): void;
  onSelect(e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }, id: string): void;
  onContext(e: { clientX: number; clientY: number; preventDefault(): void }, id: string): void;
  onDrag(e: React.DragEvent<HTMLElement>, id: string): void;
  onKeys(e: React.KeyboardEvent<HTMLElement>, id: string): void;
  onOpen(id: string): void;
  sectionRef(el: HTMLElement | null): void;
}) {
  const { t, intlLocale } = useI18n();
  const fmt = new Intl.NumberFormat(intlLocale);
  const count = (r: CheckReason) => (r === "unreadable" ? errors.length : ids.filter((id) => why.get(id) === r).length);
  const reasons = (["location", "time", "manual", "unreadable"] as const).filter((r) => count(r) > 0);
  const active = filter !== "all" && !reasons.includes(filter) ? "all" : filter;
  const rows: Array<{ kind: "media"; id: string } | { kind: "error"; path: string; message: string }> = [
    ...ids.filter((id) => active === "all" || why.get(id) === active).map((id) => ({ kind: "media" as const, id })),
    ...(active === "all" || active === "unreadable" ? errors.map((e) => ({ kind: "error" as const, ...e })) : []),
  ];
  const shown = showAll ? rows : rows.slice(0, CHECK_PAGE);
  const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;
  const time = (ms: number) => new Intl.DateTimeFormat(intlLocale, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(ms + utcOffset * 60_000));
  // Places for these files, the one closest in time first (a hint, not a decision).
  const choices = (forIds: string[]): MenuItem[] => {
    const times = forIds.map((id) => assignments.get(id)!.phoneTime);
    const mid = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
    const gap = (p: PlanGroup) => (mid < p.firstTime ? p.firstTime - mid : mid > p.lastTime ? mid - p.lastTime : 0);
    const nearest = [...places].sort((a, b) => gap(a) - gap(b))[0];
    const ordered = nearest ? [nearest, ...places.filter((p) => p !== nearest)] : [...places];
    return ordered.map((p) => ({
      label: `${String(p.seq).padStart(2, "0")} · ${placeName(p)}`,
      ...(p === nearest && places.length > 1 ? { hint: t("desktop.check.nearest") } : {}),
      onSelect: () => onSend(forIds, p.id),
    }));
  };
  const mediaRows = rows.flatMap((r) => (r.kind === "media" ? [r.id] : []));

  return (
    <section className="group attention" ref={sectionRef}>
      <header className="ghead">
        <div className="gtitle">
          <span className="label idx num">00</span>
          <Reveal as="h3" className="gtitle-text display" text={t("desktop.check.title")} delay={300} />
        </div>
        <div className="gmeta">
          <span className="label kind kind-unknown">{output === "folder" ? t("desktop.check.goesToFolder", { folder: folderName }) : t("desktop.check.stays")}</span>
          {(ids.length !== media.size || errors.length > 0) && <span className="label num">{t("count.files", { count: ids.length + errors.length })}</span>}
        </div>
      </header>

      {reasons.length > 1 && (
        <Segmented
          label={t("desktop.check.title")}
          value={active}
          onChange={onFilter}
          options={[
            { value: "all", label: `${t("desktop.check.reason.all")} · ${fmt.format(ids.length + errors.length)}` },
            ...reasons.map((r) => ({ value: r, label: `${t(`desktop.check.reason.${r}`)} · ${fmt.format(count(r))}` })),
          ]}
        />
      )}

      {places.length > 0 && mediaRows.length > 1 && (
        <div className="check-bulk">
          <Menu
            className="typed"
            label={t("desktop.check.chooseAll", { count: mediaRows.length })}
            backLabel={t("desktop.menu.back")}
            trigger={<>{t("desktop.check.chooseAll", { count: mediaRows.length })} ›</>}
            items={choices(mediaRows)}
          />
        </div>
      )}

      <ul className="issues">
        {shown.map((row) => {
          if (row.kind === "error")
            return (
              <li key={`e-${row.path}`}>
                <span className="thumb broken label" aria-hidden="true">
                  ?
                </span>
                <div className="issue-text">
                  <div className="file">{fileName(row.path)}</div>
                  <div className="meta why">{t("desktop.check.why.unreadable", { message: row.message })}</div>
                </div>
                <TextAction onClick={() => void window.shooty.reveal(row.path)}>{t("desktop.check.reveal")} ›</TextAction>
              </li>
            );
          const m = media.get(row.id)!;
          const a = assignments.get(row.id)!;
          const reason = why.get(row.id) ?? "location";
          return (
            <li
              key={row.id}
              className={`${selected.has(row.id) ? "sel" : ""} ${labelClass(marks[row.id])}`}
              aria-selected={selected.has(row.id)}
              tabIndex={0}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                onSelect(e, row.id);
              }}
              onContextMenu={(e) => onContext(e, row.id)}
              draggable
              onDragStart={(e) => onDrag(e, row.id)}
              onDoubleClick={(e) => {
                if (m.kind === "photo" && !(e.target as HTMLElement).closest("button")) onOpen(m.id);
              }}
              onKeyDown={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                onKeys(e, row.id);
              }}
            >
              <span className="thumb-box">
                <Icon name={m.kind === "video" ? "film" : "camera"} size={14} />
                <img
                  className="thumb"
                  src={window.shooty.thumbnailUrl(m.id)}
                  alt=""
                  width={90}
                  height={60}
                  loading="lazy"
                  onLoad={(e) => e.currentTarget.classList.add("loaded")}
                  onError={(e) => e.currentTarget.classList.add("broken")}
                />
              </span>
              <div className="issue-text">
                <div className="file">
                  {m.fileName}
                  <span className="label num">
                    {time(a.phoneTime)}
                    {m.cameraLabel ? ` · ${m.cameraLabel}` : ""}
                  </span>
                </div>
                <MarkControls marks={marks[row.id]} onChange={(change) => onMark(row.id, change)} inline />
                <div className="meta why">
                  {reason === "location" ? t("desktop.check.why.location", { time: time(a.phoneTime) }) : t(`desktop.check.why.${reason}`)}
                </div>
              </div>
              {reason === "time" ? (
                <TextAction onClick={() => onSetTime(row.id)}>{t("desktop.check.setTime")} ›</TextAction>
              ) : places.length > 0 ? (
                <Menu className="typed" label={`${t("desktop.check.choose")}: ${m.fileName}`} backLabel={t("desktop.menu.back")} trigger={<>{t("desktop.check.choose")} ›</>} items={choices([row.id])} />
              ) : (
                <span />
              )}
              {m.kind === "photo" && (
                <IconButton
                  className="issue-open"
                  icon="expand"
                  label={`${t("desktop.photo.open")}: ${m.fileName}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(m.id);
                  }}
                />
              )}
              <span className="box" aria-hidden="true" />
            </li>
          );
        })}
      </ul>
      {!showAll && rows.length > CHECK_PAGE && <TextAction className="less" onClick={onShowAll}>{t("desktop.check.showAll", { count: rows.length })} ›</TextAction>}
    </section>
  );
}

/** Words shown for template tokens in the folder layout menu. */
export const TOKEN_LABEL: Record<string, (t: (key: MessageKey) => string) => string> = {
  seq: () => "01",
  place: (t) => t("desktop.token.place"),
  operator: (t) => t("desktop.token.operator"),
  date: (t) => t("desktop.token.date"),
  camera: (t) => t("desktop.token.camera"),
  event: (t) => t("desktop.token.event"),
  time: (t) => t("desktop.token.time"),
  nr: () => "0001",
  original: (t) => t("desktop.token.original"),
};
