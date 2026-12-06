import { LOCALE_NAMES, LOCALES, type LocalePreference, type ShootyProfile } from "@shooty/core";
import { useEffect, useState } from "react";
import { PREVIEW_LIMITS_GB, type AppInfo, type AppSettings, type PreviewStats } from "../../../shared/types";
import { formatBytes, shortPath } from "../format";
import { useI18n } from "../i18n";
import { usePrefs } from "../prefs";
import { AvatarSettings } from "./AvatarSettings";
import { MadeIn } from "./MadeIn";
import { SyncDialog } from "./SyncDialog";
import { EditorSettings } from "./EditorSettings";
import { EventTypes } from "./EventTypes";
import { MapSettings } from "./MapSettings";
import { MyBrands } from "./MyBrands";
import { MyCameras, MyPlaces } from "./ProfileLists";
import { SessionDefaultsSettings } from "./SessionDefaults";
import { StorageSettings } from "./StorageSettings";
import { PerformanceSettings, UpdateSettings } from "./SystemSettings";
import { IconButton, Reveal, Segmented, TextAction, Toggle, useDialog } from "../ui";

const TABS = ["general", "sessions", "maps", "advanced"] as const;
type Tab = (typeof TABS)[number];

/** The settings sheet: slides in from the right, Esc or the scrim closes it. */
export function Settings({ open, onClose, onRunSetup }: { open: boolean; onClose(): void; onRunSetup(): void }) {
  const { t, preference, setPreference, intlLocale } = useI18n();
  const { motion, setMotion } = usePrefs();
  const ref = useDialog(open, onClose);
  const [version, setVersion] = useState("");
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [tab, setTab] = useState<Tab>("general");
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    void window.shooty.appInfo().then((i) => {
      setVersion(i.version);
      setInfo(i);
    });
  }, []);

  // Previews: how much they take and where, read again each time the sheet opens.
  const [stats, setStats] = useState<PreviewStats | null>(null);
  const [stored, setStored] = useState<AppSettings | null>(null);
  const [busy, setBusy] = useState<"moving" | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!open) return;
    setNote("");
    void window.shooty.previewStats().then(setStats);
    void window.shooty.getSettings().then(setStored);
  }, [open]);
  const change = async (patch: Partial<AppSettings>) => {
    setStored(await window.shooty.setSettings(patch));
    setStats(await window.shooty.previewStats());
  };
  // Typing in a name shows at once; the file is written behind it.
  const saveProfile = (profile: ShootyProfile) => {
    setStored((s) => (s ? { ...s, profile } : s));
    void window.shooty.setSettings({ profile });
  };
  const limit = stored ? (stored.previewLimitGb === null ? "none" : String(stored.previewLimitGb)) : "5";

  return (
    <div className={`sheet-layer ${open ? "open" : ""}`} aria-hidden={!open} inert={!open}>
      <div className="scrim" onClick={onClose} />
      <aside className="sheet" role="dialog" aria-modal="true" aria-label={t("settings.title")} ref={ref}>
        <div className="sheet-head">
          {open ? <Reveal as="h2" className="display" text={t("settings.title")} /> : <h2 className="display">{t("settings.title")}</h2>}
          <IconButton icon="x" label={t("settings.close")} onClick={onClose} data-autofocus />
        </div>

        <div className="settings-tabs" role="tablist" aria-label={t("settings.title")}>
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              {t(`settings.tab.${id}`)}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="settings-panel">
          {tab === "general" && (
            <>
        <section>
          <h3 className="label">{t("settings.general")}</h3>
          <div className="srow">
            <span>{t("settings.language")}</span>
            <Segmented<LocalePreference>
              label={t("settings.language")}
              value={preference}
              onChange={setPreference}
              options={[{ value: "system", label: t("settings.language.auto") }, ...LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))]}
            />
          </div>
          <div className="srow">
            <span>{t("settings.motion")}</span>
            <Segmented
              label={t("settings.motion")}
              value={motion}
              onChange={setMotion}
              options={[
                { value: "full", label: t("settings.motion.full") },
                { value: "reduced", label: t("settings.motion.reduced") },
              ]}
            />
          </div>
        </section>

              <section className="profile">
                <h3 className="label">{t("settings.profile")}</h3>
                <p className="meta settings-hint">{t("settings.profile.hint")}</p>
                <div className="actions">
                  <TextAction onClick={onRunSetup}>{t("settings.profile.setup")} ›</TextAction>
                  <TextAction onClick={() => setSyncing(true)}>{t("settings.profile.sync")} ›</TextAction>
                </div>
              </section>
              {syncing && stored && <SyncDialog profile={stored.profile} onClose={() => setSyncing(false)} onMerged={setStored} />}

              <AvatarSettings avatar={stored?.avatar} onChange={(avatar) => void change({ avatar })} />

              <UpdateSettings stored={stored} onChange={(patch) => void change(patch)} />

        <section className="about">
          <h3 className="label">{t("settings.about")}</h3>
          <div className="display about-name" translate="no">
            Shooty {version}
          </div>
          <p>{t("settings.about.line")}</p>
          <div className="actions">
            <TextAction onClick={() => void window.shooty.openReleases()}>{t("settings.about.releases")} ›</TextAction>
            <TextAction onClick={() => void window.shooty.openLogs()}>{t("settings.about.logs")} ›</TextAction>
          </div>
          <MadeIn />
        </section>
            </>
          )}

          {tab === "sessions" && (
            <>
              {stored && (
                <>
                  <section className="my-places">
                    <h3 className="label">{t("settings.places")}</h3>
                    <p className="meta settings-hint">{t("settings.places.hint")}</p>
                    <MyPlaces profile={stored.profile} editable onChange={saveProfile} />
                  </section>
                  <section className="my-brands">
                    <h3 className="label">{t("ob.cameras.title")}</h3>
                    <MyBrands profile={stored.profile} onChange={saveProfile} />
                  </section>
                  <section className="my-cameras">
                    <h3 className="label">{t("settings.cameras")}</h3>
                    <p className="meta settings-hint">{t("settings.cameras.hint")}</p>
                    <MyCameras profile={stored.profile} owners onChange={saveProfile} />
                  </section>
                </>
              )}
              <EventTypes stored={stored} onChange={(eventTypes) => void change({ eventTypes })} />
              <EditorSettings open={open && tab === "sessions"} stored={stored} onChange={(patch) => void change(patch)} />
              <SessionDefaultsSettings stored={stored} onChange={(patch) => void change(patch)} />
            </>
          )}

          {tab === "maps" && <MapSettings open={open} />}

          {tab === "advanced" && (
            <>
              <StorageSettings open={open} />

        <section className="previews">
          <h3 className="label">{t("settings.previews")}</h3>
          <div className="srow">
            <span>{t("settings.previews.used")}</span>
            <span className="num">
              {stats ? `${formatBytes(stats.bytes, intlLocale)} · ${t("settings.previews.count", { count: stats.count })}` : "…"}
            </span>
          </div>
          <div className="srow">
            <span>{t("settings.previews.folder")}</span>
            <span className="meta path" title={stats?.folder}>
              {stats ? shortPath(stats.folder) : "…"}
            </span>
          </div>
          <div className="srow">
            <span>{t("settings.previews.limit")}</span>
            <Segmented
              label={t("settings.previews.limit")}
              value={limit}
              onChange={(v) => void change({ previewLimitGb: v === "none" ? null : Number(v) })}
              options={[
                ...PREVIEW_LIMITS_GB.map((gb) => ({ value: String(gb), label: `${gb} GB` })),
                { value: "none", label: t("settings.previews.noLimit") },
              ]}
            />
          </div>
          <div className="srow">
            <span>{t("settings.previews.cleanAfterMove")}</span>
            <Toggle
              label={t("settings.previews.cleanAfterMove")}
              checked={stored?.previewCleanAfterMove ?? false}
              onChange={(v) => void change({ previewCleanAfterMove: v })}
            />
          </div>
          <p className="meta previews-hint">{t("settings.previews.hint")}</p>
          <div className="actions">
            <TextAction
              disabled={busy !== null}
              onClick={async () => {
                setBusy("moving");
                try {
                  const next = await window.shooty.movePreviews();
                  if (next) setStats(next);
                } finally {
                  setBusy(null);
                }
              }}
            >
              {busy === "moving" ? t("settings.previews.moving") : `${t("settings.previews.move")} ›`}
            </TextAction>
            <TextAction
              disabled={busy !== null || !stats?.count}
              onClick={async () => {
                setStats(await window.shooty.clearPreviews());
                setNote(t("settings.previews.cleared"));
              }}
            >
              {t("settings.previews.clear")} ›
            </TextAction>
            <TextAction
              onClick={async () => {
                await window.shooty.clearScanCache();
                setNote(t("settings.reads.cleared"));
              }}
            >
              {t("settings.reads.clear")} ›
            </TextAction>
          </div>
          <p className="meta" role="status">
            {note}
          </p>
        </section>

              <PerformanceSettings stored={stored} info={info} onChange={(patch) => void change(patch)} />
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
