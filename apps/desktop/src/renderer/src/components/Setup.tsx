import { useState } from "react";
import type { AppSettings, LoadedReport } from "../../../shared/types";
import { shortPath } from "../format";
import { useI18n } from "../i18n";
import { RecentProjects } from "./RecentProjects";
import { Buddy } from "./Buddy";
import { MadeIn } from "./MadeIn";
import { ReportProfileDialog, takeReportProfile } from "./ProfileChoice";
import { DEFAULT_AVATAR } from "../avatar";
import type { AvatarOptions } from "../../../shared/types";
import { Button, IconButton, Reveal, Select, TextAction } from "../ui";
import type { EventPreset, ShootyProfile } from "@shooty/core";

export interface OperatorDraft {
  id: string;
  name: string;
  folders: string[];
  reports: LoadedReport[];
}

/** People who actually brought files: only they count as shooters. */
export const activeShooters = (operators: readonly OperatorDraft[]) => operators.filter((o) => o.folders.length > 0);

/**
 * The name to show and use: what the user typed; "You" when someone shoots alone and didn't
 * bother with a name; "Shooter 2" otherwise (a team must name everyone before it can continue).
 */
export function operatorLabel(
  op: OperatorDraft,
  index: number,
  t: (key: "desktop.operator.default" | "desktop.operator.you", params?: { n: number }) => string,
  solo: boolean,
) {
  return op.name.trim() || (solo ? t("desktop.operator.you") : t("desktop.operator.default", { n: index + 1 }));
}


export function Setup({
  operators,
  onChange,
  onAnalyze,
  onOpenProject,
  avatar,
  eventTypes = [],
  eventType = null,
  onEventType,
  onSettings,
}: {
  operators: OperatorDraft[];
  onChange(operators: OperatorDraft[]): void;
  onAnalyze(): void;
  onOpenProject(id: string): void;
  avatar?: AvatarOptions;
  /** Built-in and the user's own event types; picking one sets up the session (name, places, layout). */
  eventTypes?: EventPreset[];
  eventType?: EventPreset | null;
  onEventType?(preset: EventPreset | null): void;
  /** The profile changed (a phone report's profile was combined or taken). */
  onSettings?(settings: AppSettings): void;
}) {
  const { t } = useI18n();
  const update = (id: string, patch: Partial<OperatorDraft>) => onChange(operators.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const shooters = activeShooters(operators);
  const solo = shooters.length <= 1;
  // One person may stay anonymous ("You"); in a team every shooter needs a name.
  const unnamed = solo ? [] : shooters.filter((o) => !o.name.trim());
  const canAnalyze = shooters.length > 0 && unnamed.length === 0;
  const buddyHint =
    shooters.length === 0
      ? t("buddy.addFolder")
      : unnamed.length > 0
        ? t("buddy.names")
        : shooters.some((o) => !o.reports.some((r) => r.report))
          ? t("buddy.addReport")
          : t("buddy.ready");

  const [offer, setOffer] = useState<{ profile: ShootyProfile; fileName: string } | null>(null);
  const addFolders = async (op: OperatorDraft) => {
    const folders = await window.shooty.pickFolders();
    if (folders.length) update(op.id, { folders: [...new Set([...op.folders, ...folders])] });
  };
  const addReports = async (op: OperatorDraft) => {
    const reports = await window.shooty.pickReports();
    const known = new Set(op.reports.map((r) => r.path));
    const added = reports.filter((r) => !known.has(r.path));
    if (reports.length) update(op.id, { reports: [...op.reports, ...added] });
    // A phone report carries the phone's profile: offer it, once per report.
    if (onSettings) setOffer(takeReportProfile(added));
  };

  return (
    <div className="setup">
      <div className="setup-scroll">
        <header className="setup-head">
          <Reveal as="h1" className="display" text={t("desktop.setup.title")} />
          <p className="lede rise" style={{ ["--d" as string]: "200ms" }}>
            {t("desktop.setup.subtitle")}
          </p>
        </header>

        {onEventType && eventTypes.length > 0 && (
          <div className="event-pick rise" style={{ ["--d" as string]: "240ms" }}>
            <span className="label">{t("desktop.setup.eventType")}</span>
            <Select<string>
              label={t("desktop.setup.eventType")}
              value={eventType?.id ?? ""}
              onChange={(id) => onEventType(eventTypes.find((e) => e.id === id) ?? null)}
              options={[{ value: "", label: t("desktop.setup.eventType.none") }, ...eventTypes.map((e) => ({ value: e.id, label: e.name }))]}
            />
            {eventType && (
              <span className="meta event-pick-what">
                {eventType.places.length ? eventType.places.map((p) => p.name).join(", ") : eventType.description}
              </span>
            )}
          </div>
        )}

        <ol className="shooters">
          {operators.map((op, index) => (
            <li key={op.id} className="shooter rise" style={{ ["--d" as string]: `${260 + index * 80}ms` }}>
              <div className="shooter-head">
                <span className="label idx num">{String(index + 1).padStart(2, "0")}</span>
                {/* The hint is our own text, not a placeholder: when a second person is added it
                    changes from "Your name (optional)" to "Member's name", and fades across
                    instead of jumping. */}
                <span className="name-field">
                  <input
                    className="name-input"
                    name={`shooter-${index + 1}`}
                    autoComplete="off"
                    spellCheck={false}
                    value={op.name}
                    aria-invalid={unnamed.includes(op)}
                    aria-label={t("desktop.operator.name")}
                    onChange={(e) => update(op.id, { name: e.target.value })}
                  />
                  {!op.name && (
                    <span key={solo && operators.length === 1 ? "solo" : "team"} className="name-ghost" aria-hidden="true">
                      {solo && operators.length === 1 ? t("desktop.operator.placeholder.solo") : t("desktop.operator.placeholder")}
                    </span>
                  )}
                </span>
                {operators.length > 1 && (
                  <IconButton icon="x" size={14} label={t("desktop.operator.remove")} onClick={() => onChange(operators.filter((o) => o.id !== op.id))} />
                )}
              </div>

              <div className="shooter-body">
                <div className="sources">
                  <h3 className="label">{t("desktop.operator.folders")}</h3>
                  <ul className="paths">
                    {op.folders.map((f) => (
                      <li key={f} title={f}>
                        <span className="path-text">{shortPath(f)}</span>
                        <IconButton icon="x" size={12} label={t("desktop.operator.remove")} onClick={() => update(op.id, { folders: op.folders.filter((x) => x !== f) })} />
                      </li>
                    ))}
                  </ul>
                  <TextAction onClick={() => void addFolders(op)}>+ {t("desktop.operator.addFolder")}</TextAction>
                </div>

                <div className="sources">
                  <h3 className="label">{t("desktop.operator.reports")}</h3>
                  <ul className="paths">
                    {op.reports.map((r) => (
                      <li key={r.path} title={r.error ?? r.path} className={r.error ? "bad" : ""}>
                        <span className="path-text">{r.fileName}</span>
                        <span className="label num">{r.report ? t("count.places", { count: r.report.places.length }) : t("desktop.report.invalid")}</span>
                        <IconButton icon="x" size={12} label={t("desktop.operator.remove")} onClick={() => update(op.id, { reports: op.reports.filter((x) => x.path !== r.path) })} />
                      </li>
                    ))}
                  </ul>
                  <TextAction onClick={() => void addReports(op)}>+ {t("desktop.operator.addReport")}</TextAction>
                </div>
              </div>

              {op.folders.length > 0 && !op.reports.some((r) => r.report) && (
                <p className="warn-line">
                  <span className="rec" aria-hidden="true" />
                  {t("desktop.operator.noReport")}
                </p>
              )}
            </li>
          ))}
        </ol>

        <TextAction className="add-shooter" onClick={() => onChange([...operators, { id: crypto.randomUUID(), name: "", folders: [], reports: [] }])}>
          + {t("desktop.operator.add")}
        </TextAction>

        <RecentProjects onOpen={onOpenProject} />
      </div>

      {/* The little photographer, saying what comes next. Only where there's room. */}
      <aside className="buddy-aside" aria-label={t("buddy.label")}>
        <Buddy avatar={avatar ?? DEFAULT_AVATAR} label={t("buddy.label")} hint={buddyHint} />
      </aside>

      <footer className="setup-foot">
        <div className="foot-text">
          <p>{t("desktop.privacy")}</p>
          <MadeIn className="foot-made" />
        </div>
        <div className="foot-action">
          {shooters.length === 0 && <span className="hint">{t("desktop.setup.needFolder")}</span>}
          {unnamed.length > 0 && <span className="hint warn">{t("desktop.setup.needNames")}</span>}
          <Button variant="primary" icon={undefined} disabled={!canAnalyze} onClick={onAnalyze}>
            {t("desktop.setup.analyze")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        </div>
      </footer>
      {offer && onSettings && <ReportProfileDialog offer={offer} onClose={() => setOffer(null)} onMerged={onSettings} />}
    </div>
  );
}
