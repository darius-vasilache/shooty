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
import { useMemo, useRef, useState } from "react";
import type { ApplyRequest, ScanResult, ScannedMedia } from "../../../shared/types";
import { formatOffset, formatTimeRange } from "../format";
import { useI18n } from "../i18n";
import { Button, Icon, Segmented, Toggle } from "../ui";
import { operatorLabel, type OperatorDraft } from "./Setup";

const KIND_LABEL: Record<GroupKind, MessageKey> = {
  manual: "desktop.kind.manual",
  predefined: "desktop.kind.predefined",
  auto: "desktop.kind.auto",
  unknown: "desktop.kind.unknown",
};

const PAGE = 48;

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
  const [destination, setDestination] = useState(operators.find((o) => o.folders.length)?.folders[0] ?? "");
  const multi = operators.filter((o) => o.folders.length).length > 1;
  const event = firstReport?.event;
  const eventTemplate = event?.output?.template && isValidTemplate(event.output.template) ? event.output.template : undefined;
  const [template, setTemplate] = useState(
    eventTemplate && multi && !eventTemplate.includes("{operator}")
      ? `${eventTemplate}/{operator}`
      : (eventTemplate ?? (multi ? "{seq} - {place}/{operator}" : "{seq} - {place}")),
  );
  const [writeGps, setWriteGps] = useState(event?.output?.writeGps ?? true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const sectionRefs = useRef(new Map<string, HTMLElement>());

  const media = useMemo(() => new Map(scan.media.map((m) => [m.id, m])), [scan.media]);

  const plan: Plan = useMemo(
    () =>
      organize({
        operators: operators.map((o) => ({ id: o.id, name: o.name, reports: reports[o.id] ?? [] })),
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

  const cameras = useMemo(() => {
    const byClock = new Map<string, { label: string; kind: ScannedMedia["kind"]; count: number; basis: ScannedMedia["timeBasis"] }>();
    for (const m of scan.media) {
      const entry = byClock.get(m.clock) ?? { label: m.cameraLabel, kind: m.kind, count: 0, basis: m.timeBasis };
      entry.count++;
      byClock.set(m.clock, entry);
    }
    return [...byClock.entries()].map(([clock, c]) => {
      const sync = scan.syncs.find((s) => s.clock === clock);
      const drift = sync ? (c.basis === "utc" ? sync.cameraTime : sync.cameraTime - utcOffset * 60_000) - sync.phoneTime : null;
      return { clock, ...c, drift };
    });
  }, [scan, utcOffset]);

  const warnings = [
    ...plan.warnings.map((w) =>
      describeWarning(w.code === "clock-not-synced" ? { ...w, clock: cameraName(scan.media.find((m) => m.clock === w.clock)?.cameraLabel) } : w, { t, locale }),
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
    onApply({ destination, writeGps, moves }, plan.groups.length);
  };

  if (scan.media.length === 0) {
    return (
      <div className="empty">
        <Icon name="camera" size={28} />
        <p>{t("desktop.review.empty")}</p>
        <Button icon="back" onClick={onBack}>
          {t("desktop.back")}
        </Button>
      </div>
    );
  }

  return (
    <div className="review">
      <aside className="sidebar">
        <div className="sidebar-head">
          <Button variant="ghost" icon="back" onClick={onBack}>
            {t("desktop.back")}
          </Button>
        </div>
        {event && (
          <div className="event-badge" style={{ ["--event" as string]: event.color ?? "var(--color-accent)" }}>
            <span className="event-dot" />
            {event.name}
          </div>
        )}
        <div className="section-label">{t("desktop.review.places")}</div>
        <ul className="place-list">
          {plan.groups.map((g) => (
            <li key={g.id}>
              <button
                className={`place-item ${active === g.id ? "active" : ""}`}
                onClick={() => {
                  setActive(g.id);
                  sectionRefs.current.get(g.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                <span className={`kind-dot kind-${g.kind}`} />
                <span className="place-seq">{String(g.seq).padStart(2, "0")}</span>
                <span className="place-name">{groupName(g)}</span>
                <span className="place-count">{g.mediaIds.length}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="section-label">{t("desktop.cameras")}</div>
        <ul className="camera-list">
          {cameras.map((c) => (
            <li key={c.clock} className="camera">
              <Icon name={c.kind === "video" ? "film" : "camera"} size={14} />
              <div>
                <div className="camera-name">{cameraName(c.label)}</div>
                <div className={`camera-sync ${c.drift === null ? "missing" : "ok"}`}>
                  {c.drift === null
                    ? t("desktop.sync.missing")
                    : Math.abs(c.drift) < 1500
                      ? t("desktop.sync.exact")
                      : t("desktop.sync.ok", { offset: formatOffset(c.drift) })}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </aside>

      <main className="grid-pane">
        {warnings.length > 0 && (
          <div className="banner">
            <Icon name="alert" size={15} />
            <ul>
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
        {plan.groups.map((g) => {
          const items = g.mediaIds.map((id) => media.get(id)!);
          const photos = items.filter((m) => m.kind === "photo").length;
          const videos = items.length - photos;
          const shown = expanded[g.id] ? items : items.slice(0, PAGE);
          return (
            <section
              key={g.id}
              className="group"
              ref={(el) => {
                if (el) sectionRefs.current.set(g.id, el);
              }}
            >
              <header className="group-head">
                <span className="group-seq">{String(g.seq).padStart(2, "0")}</span>
                <input
                  className="group-name"
                  value={names[g.id] ?? g.name}
                  title={t("desktop.review.rename")}
                  onChange={(e) => setNames({ ...names, [g.id]: e.target.value })}
                />
                <span className={`kind-chip kind-${g.kind}`}>{t(KIND_LABEL[g.kind])}</span>
                <span className="group-meta">
                  {[photos ? t("count.photos", { count: photos }) : "", videos ? t("count.videos", { count: videos }) : ""]
                    .filter(Boolean)
                    .join(" · ")}
                  <span className="dot-sep">·</span>
                  {formatTimeRange(g.firstTime, g.lastTime, intlLocale, utcOffset)}
                </span>
              </header>
              <div className="tiles">
                {shown.map((m) => {
                  const a = assignments.get(m.id)!;
                  const tip = [m.fileName, cameraName(m.cameraLabel), describeReason(a.reason, { t, locale }), m.timeSource === "file" ? t("desktop.fileTime") : ""]
                    .filter(Boolean)
                    .join("\n");
                  return (
                    <figure key={m.id} className={`tile ${m.kind}`} title={tip}>
                      {m.kind === "photo" ? (
                        <img
                          src={window.shooty.thumbnailUrl(m.id)}
                          loading="lazy"
                          decoding="async"
                          alt=""
                          onError={(e) => e.currentTarget.classList.add("broken")}
                        />
                      ) : (
                        <Icon name="film" size={22} />
                      )}
                      {a.reason === "transit" && <span className="tile-badge">↝</span>}
                      <figcaption>{m.fileName}</figcaption>
                    </figure>
                  );
                })}
              </div>
              {items.length > shown.length && (
                <button className="more" onClick={() => setExpanded({ ...expanded, [g.id]: true })}>
                  {t("desktop.review.more", { count: items.length - shown.length })}
                </button>
              )}
            </section>
          );
        })}
      </main>

      <aside className="panel">
        <div className="panel-section">
          <div className="section-label">{t("desktop.options")}</div>
          <label className="field">
            <span className="field-row">
              {t("desktop.options.radius")}
              <strong>{options.radiusMeters} m</strong>
            </span>
            <input
              type="range"
              min={50}
              max={1000}
              step={25}
              value={options.radiusMeters}
              onChange={(e) => setOptions({ ...options, radiusMeters: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            <span className="field-row">
              {t("desktop.options.dwell")}
              <strong>{Math.round(options.minDwellMs / 60_000)} min</strong>
            </span>
            <input
              type="range"
              min={1}
              max={30}
              step={1}
              value={Math.round(options.minDwellMs / 60_000)}
              onChange={(e) => setOptions({ ...options, minDwellMs: Number(e.target.value) * 60_000 })}
            />
          </label>
          <div className="field">
            <span className="field-row">{t("desktop.options.transit")}</span>
            <Segmented
              value={options.transit}
              onChange={(transit) => setOptions({ ...options, transit })}
              options={[
                { value: "nearest-in-time", label: t("desktop.options.transit.nearest") },
                { value: "unknown", label: t("desktop.options.transit.unknown") },
              ]}
            />
          </div>
        </div>

        <div className="panel-section">
          <div className="section-label">{t("desktop.output")}</div>
          <div className="field">
            <span className="field-row">{t("desktop.output.destination")}</span>
            <div className="destination">
              <Icon name="folder" size={14} />
              <span title={destination}>{destination}</span>
              <button onClick={() => void changeDestination()}>{t("desktop.output.change")}</button>
            </div>
          </div>
          <label className="field">
            <span className="field-row">{t("desktop.output.layout")}</span>
            <select className="select" value={template} onChange={(e) => setTemplate(e.target.value)}>
              {templates.map((tpl) => (
                <option key={tpl} value={tpl}>
                  {sampleLabel(tpl)}
                </option>
              ))}
            </select>
          </label>
          <div className="field toggle-field">
            <div>
              <div>{t("desktop.output.gps")}</div>
              <div className="hint">{t("desktop.output.gpsHint")}</div>
            </div>
            <Toggle checked={writeGps} onChange={setWriteGps} label={t("desktop.output.gps")} />
          </div>
        </div>

        <div className="panel-section grow">
          <div className="section-label">{t("desktop.output.preview")}</div>
          <ul className="tree">
            {folderPreview.slice(0, 12).map(([path, count]) => (
              <li key={path}>
                <Icon name="folder" size={13} />
                <span>{path}</span>
                <em>{count}</em>
              </li>
            ))}
            {folderPreview.length > 12 && <li className="muted">…</li>}
          </ul>
        </div>

        <div className="panel-foot">
          <Button variant="primary" className="wide" disabled={!destination} onClick={() => setConfirming(true)}>
            {t("desktop.apply", { count: moves.length })}
          </Button>
        </div>
      </aside>

      {confirming && (
        <div className="modal-backdrop" onClick={() => setConfirming(false)}>
          <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
            <h2>{t("desktop.confirm.title")}</h2>
            <p>{t("desktop.confirm.body", { destination })}</p>
            <div className="modal-actions">
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                {t("desktop.cancel")}
              </Button>
              <Button variant="primary" autoFocus onClick={apply}>
                {t("desktop.confirm.go")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
