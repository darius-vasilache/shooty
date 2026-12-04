import {
  describeReason,
  describeWarning,
  formatLocalDate,
  isValidTemplate,
  organize,
  renderPathTemplate,
  type GroupKind,
  type MessageKey,
  type OrganizeOptions,
  type Plan,
  type PlanGroup,
  type Report,
} from "@shooty/core";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ApplyRequest, ScanResult, ScannedMedia } from "../../../shared/types";
import { formatOffset, formatTimeRange, shortPath } from "../format";
import { useI18n } from "../i18n";
import { Button, Icon, Modal, ProgressLine, Reveal, Segmented, Select, Slider, TextAction, Toggle, useCountUp } from "../ui";
import { operatorLabel, type OperatorDraft } from "./Setup";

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
}

export function Review({ operators, scan, onBack, onApply }: Props) {
  const { t, locale, intlLocale } = useI18n();
  const reports = useMemo(
    () => Object.fromEntries(operators.map((o) => [o.id, o.reports.flatMap((r) => (r.report ? [r.report] : []))])) as Record<string, Report[]>,
    [operators],
  );
  const firstReport = Object.values(reports).flat()[0];
  const utcOffset = firstReport?.utcOffsetMinutes ?? -new Date().getTimezoneOffset();

  const [options, setOptions] = useState<Pick<OrganizeOptions, "radiusMeters" | "minDwellMs" | "transit">>({
    radiusMeters: firstReport?.settings.radiusMeters ?? 200,
    minDwellMs: firstReport?.settings.minDwellMs ?? 5 * 60_000,
    transit: firstReport?.settings.transit ?? "nearest-in-time",
  });
  const [names, setNames] = useState<Record<string, string>>({});
  const [destination, setDestination] = useState(() => parentFolder(operators.find((o) => o.folders.length)?.folders[0] ?? ""));
  const multi = operators.filter((o) => o.folders.length).length > 1;
  const event = firstReport?.event;
  const eventTemplate = event?.output?.template && isValidTemplate(event.output.template) ? event.output.template : undefined;
  const [template, setTemplate] = useState(
    eventTemplate && multi && !eventTemplate.includes("{operator}")
      ? `${eventTemplate}/{operator}`
      : (eventTemplate ?? (multi ? "{seq} - {place}/{operator}" : "{seq} - {place}")),
  );
  const [writeGps, setWriteGps] = useState(event?.output?.writeGps ?? true);
  const [folder, setFolder] = useState(() => {
    const first = scan.media.reduce((min, m) => Math.min(min, m.captureTime), Number.POSITIVE_INFINITY);
    const date = Number.isFinite(first) ? formatLocalDate(first, utcOffset) : "";
    return [event?.name ?? sessionLabel(scan.media, t), date].filter(Boolean).join(" ");
  });
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  // Log profiles are found while a clip's tile is drawn; ask once it has loaded.
  const [clipLogs, setClipLogs] = useState<Record<string, NonNullable<ScannedMedia["log"]>>>({});
  // Tiles whose preview has arrived (or failed): the rest show a loading line.
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
  const markReady = (id: string) => setReady((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  const [active, setActive] = useState<string | null>(null);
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

  const plan: Plan = useMemo(
    () =>
      organize({
        operators: operators.filter((o) => o.folders.length).map((o) => ({ id: o.id, name: o.name, reports: reports[o.id] ?? [] })),
        media: scan.media,
        syncPoints: scan.syncs,
        options,
        locale,
      }),
    [operators, reports, scan, options, locale],
  );
  const assignments = useMemo(() => new Map(plan.assignments.map((a) => [a.mediaId, a])), [plan]);
  const groupName = (g: PlanGroup) => names[g.id]?.trim() || g.name;
  const cameraName = (label: string | undefined) => label || t("desktop.camera.unknown");

  const operatorName = useMemo(() => new Map(operators.map((o, i) => [o.id, operatorLabel(o, i, t)])), [operators, t]);
  const moves = useMemo(
    () =>
      plan.groups.flatMap((g) =>
        g.mediaIds.map((id) => {
          const m = media.get(id)!;
          const a = assignments.get(id)!;
          return {
            mediaId: id,
            segments: renderPathTemplate(template, {
              seq: g.seq,
              place: groupName(g),
              date: formatLocalDate(a.phoneTime, utcOffset),
              operator: operatorName.get(m.operatorId),
              camera: cameraName(m.cameraLabel),
            }),
            ...(a.position && m.kind === "photo" ? { gps: a.position } : {}),
          };
        }),
      ),
    // groupName depends on names
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, template, names, media, assignments, operatorName, utcOffset],
  );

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
    const body = (clock: string) => clock.split(":").slice(0, -2).join(":");
    const byBody = new Map<
      string,
      { clock: string; label: string; kinds: Set<ScannedMedia["kind"]>; count: number; operators: Set<string>; clocks: Map<string, ScannedMedia["timeBasis"]> }
    >();
    for (const m of scan.media) {
      const key = body(m.clock);
      const entry = byBody.get(key) ?? { clock: key, label: m.cameraLabel, kinds: new Set(), count: 0, operators: new Set<string>(), clocks: new Map() };
      entry.count++;
      entry.kinds.add(m.kind);
      entry.operators.add(operatorName.get(m.operatorId) ?? "");
      entry.clocks.set(m.clock, m.timeBasis);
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
      return { ...c, kind: c.kinds.has("photo") ? ("photo" as const) : ("video" as const), drift: synced ? drift : null };
    });
  }, [scan, utcOffset, operatorName]);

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
    ...(scan.errors.length ? [t("desktop.scan.errors", { count: scan.errors.length })] : []),
  ];

  const templates = [
    ...new Set([template, "{seq} - {place}", "{date}/{seq} - {place}", "{seq} - {place}/{operator}", "{date}/{seq} - {place}/{operator}"]),
  ];
  const sample = plan.groups[0];
  const sampleLabel = (tpl: string) =>
    sample
      ? renderPathTemplate(tpl, {
          seq: sample.seq,
          place: groupName(sample),
          date: formatLocalDate(sample.firstTime, utcOffset),
          operator: operators[0] ? operatorLabel(operators[0], 0, t) : undefined,
          camera: "",
        }).join(" / ")
      : tpl;

  const changeDestination = async () => {
    const picked = await window.shooty.pickDestination();
    if (picked) setDestination(picked);
  };

  const apply = () => {
    setConfirming(false);
    onApply({ destination, folder, writeGps, moves }, plan.groups.length);
  };
  const finalPath = folder.trim() ? joinPath(destination, folder.trim()) : destination;

  const fmt = new Intl.NumberFormat(intlLocale);
  const total = useCountUp(scan.media.length);
  // The tiles each place shows right now, to report how many previews are still on their way.
  // Only the first two rows of each place: they load right away. Tiles opened with "+N files"
  // load as they scroll into view, so they'd keep this from ever finishing.
  const shownIds = plan.groups.flatMap((g) => g.mediaIds.slice(0, g.mediaIds.length > PREVIEW + 1 ? PREVIEW : PREVIEW + 1));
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
    sectionRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="review">
      <aside className="rail" aria-label={t("desktop.review.places")}>
        <TextAction className="back" onClick={onBack}>
          ‹ {t("desktop.back")}
        </TextAction>
        <div className="event">
          <span className="label">{event ? `${t("desktop.event")} · ${sessionName}` : sessionName}</span>
          {event && <Reveal as="h2" className="display" text={event.name} delay={60} />}
        </div>

        <section className="block rise" style={{ ["--d" as string]: "200ms" }}>
          <h3 className="label">{t("desktop.review.places")}</h3>
          <ol className="rows">
            {plan.groups.map((g) => (
              <li key={g.id}>
                <button className={active === g.id ? "current" : ""} onClick={() => jumpTo(g.id)}>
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
                <li key={c.clock} className={c.drift === null ? "warn" : ""}>
                  <div className="model">
                    <span className="model-name">{cameraName(c.label)}</span>
                    {c.kind === "video" && <Icon name="film" size={12} />}
                    <span className="label num count">{fmt.format(c.count)}</span>
                  </div>
                  <div className="status" title={c.drift === null ? t("desktop.sync.missing") : undefined}>
                    <span className="tick" aria-hidden="true" />
                    <span className="meta num">
                      {c.drift === null
                        ? t("desktop.sync.short.missing")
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
        <div className="hero">
          <div className="display big num" aria-label={t("count.files", { count: scan.media.length })}>
            {fmt.format(total)}
          </div>
          <div className="side rise" style={{ ["--d" as string]: "200ms" }}>
            <span className="label unit">{t("desktop.review.unit", { count: scan.media.length })}</span>
            <span className="meta">
              {t("desktop.review.inPlaces", { places: t("count.places", { count: plan.groups.length }) })}
              {shooters > 1 ? ` · ${t("desktop.shooters", { count: shooters })}` : ""}
            </span>
            {span && <span className="label num">{span}</span>}
            {shownIds.length > 0 && shownReady < shownIds.length && (
              <div className="previews-progress" role="status" aria-live="polite">
                <ProgressLine value={shownReady / shownIds.length} />
                <span className="meta num">{t("desktop.review.previews", { done: shownReady, total: shownIds.length })}</span>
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

        {plan.groups.map((g, gi) => {
          const items = g.mediaIds.map((id) => media.get(id)!);
          const photos = items.filter((m) => m.kind === "photo").length;
          const videos = items.length - photos;
          const open = Boolean(expanded[g.id]);
          const shown = open ? items : items.slice(0, items.length > PREVIEW + 1 ? PREVIEW : PREVIEW + 1);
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
                    className="gname display rise"
                    style={{ ["--d" as string]: `${base}ms` }}
                    rows={1}
                    value={names[g.id] ?? g.name}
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
                  <span className={`label kind kind-${g.kind}`}>{t(KIND_LABEL[g.kind])}</span>
                  <span className="label num">
                    {[photos ? t("count.photos", { count: photos }) : "", videos ? t("count.videos", { count: videos }) : ""].filter(Boolean).join(" · ")}
                    {" · "}
                    {formatTimeRange(g.firstTime, g.lastTime, intlLocale, utcOffset)}
                  </span>
                </div>
              </header>
              <div className="tiles">
                {shown.map((m, i) => {
                  const a = assignments.get(m.id)!;
                  const tip = [
                    m.fileName,
                    cameraName(m.cameraLabel),
                    clipLogs[m.id] ? t("desktop.review.logPreview", { profile: LOG_LABEL[clipLogs[m.id]!] }) : "",
                    describeReason(a.reason, { t, locale }),
                    m.timeSource === "file" ? t("desktop.fileTime") : "",
                  ]
                    .filter(Boolean)
                    .join("\n");
                  return (
                    <figure
                      key={m.id}
                      className={`tile ${m.kind} ${i < PREVIEW + 1 ? "in" : ""} ${ready.has(m.id) ? "" : "loading"}`}
                      aria-busy={!ready.has(m.id)}
                      style={i < PREVIEW + 1 ? { ["--d" as string]: `${base + 120 + i * 35}ms` } : undefined}
                      title={tip}
                    >
                      {m.kind === "video" && (
                        <span className="clip" aria-hidden="true">
                          <Icon name="film" size={20} />
                        </span>
                      )}
                      <img
                        src={window.shooty.thumbnailUrl(m.id)}
                        loading={i < PREVIEW + 1 ? "eager" : "lazy"}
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
                      <figcaption className="label">{m.fileName}</figcaption>
                    </figure>
                  );
                })}
                {hidden > 0 && (
                  <button
                    className="tile more in"
                    style={{ ["--d" as string]: `${base + 120 + PREVIEW * 35}ms` }}
                    onClick={() => setExpanded({ ...expanded, [g.id]: true })}
                  >
                    <span className="label num">{t("desktop.review.moreTile", { count: hidden })}</span>
                  </button>
                )}
              </div>
              {open && items.length > PREVIEW + 1 && (
                <TextAction className="less" onClick={() => setExpanded({ ...expanded, [g.id]: false })}>
                  {t("desktop.review.showLess")} ›
                </TextAction>
              )}
            </section>
          );
        })}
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
            <div className="switch-row">
              <div>
                {t("desktop.output.gps")}
                <small>{t("desktop.output.gpsHint")}</small>
              </div>
              <Toggle checked={writeGps} onChange={setWriteGps} label={t("desktop.output.gps")} />
            </div>
          </section>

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
        </div>

        <div className="cta-wrap rise" style={{ ["--d" as string]: "400ms" }}>
          <Button variant="primary" className="wide" disabled={!destination || moves.length === 0} onClick={() => setConfirming(true)}>
            {t("desktop.apply", { count: moves.length })}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
          <span className="meta note">{t("desktop.apply.note")}</span>
        </div>
      </aside>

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
function formatDuration(sec: number): string {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/** Words shown for template tokens in the folder layout menu. */
const TOKEN_LABEL: Record<string, (t: (key: MessageKey) => string) => string> = {
  seq: () => "01",
  place: (t) => t("desktop.token.place"),
  operator: (t) => t("desktop.token.operator"),
  date: (t) => t("desktop.token.date"),
  camera: (t) => t("desktop.token.camera"),
};
