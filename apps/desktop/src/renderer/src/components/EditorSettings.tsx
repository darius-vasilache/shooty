import { useEffect, useState } from "react";
import type { AppSettings, EditingProgram, EditorStatus } from "../../../shared/types";
import { useI18n } from "../i18n";
import { TextAction, Toggle } from "../ui";

const PROGRAMS: readonly EditingProgram[] = ["resolve", "lightroom"];

/** "0.10.0" > "0.9.2". */
export const newerVersion = (a: string, b: string) => {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
};

/** Add-ons installed and older than the ones Shooty carries. */
export const outdated = (status: EditorStatus | null) =>
  PROGRAMS.filter((p) => status?.[p].enabled && status[p].installed && newerVersion(status[p].latest, status[p].installed!));

/**
 * Settings › Sessions › Editing programs: Shooty's add-on in DaVinci Resolve and in Lightroom
 * Classic, each with its own version: on / off, update, install again; update all; and the
 * Premiere Pro XML for whoever wants it.
 */
export function EditorSettings({ open, stored, onChange }: { open: boolean; stored: AppSettings | null; onChange(patch: Partial<AppSettings>): void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<EditorStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) void window.shooty.editorStatus().then(setStatus);
  }, [open]);

  const run = async (key: string, task: () => Promise<EditorStatus>) => {
    setBusy(key);
    setError("");
    try {
      setStatus(await task());
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(e));
    } finally {
      setBusy(null);
    }
  };
  const behind = outdated(status);

  return (
    <section className="editors">
      <h3 className="label">{t("editors")}</h3>
      <p className="meta settings-hint">{t("editors.hint")}</p>
      <ul className="event-type-list">
        {PROGRAMS.filter((p) => status?.[p].available).map((p) => {
          const s = status![p];
          const on = s.enabled && s.installed !== null;
          const older = on && newerVersion(s.latest, s.installed!);
          const state = !s.enabled
            ? t("editors.off")
            : s.installed
              ? older
                ? t("editors.older", { installed: s.installed, latest: s.latest })
                : t("editors.installedVersion", { version: s.installed })
              : s.found
                ? t("editors.notInstalled")
                : t("editors.notFound");
          return (
            <li key={p}>
              <div className="srow addon-head">
                <span>{t(`editors.${p}`)}</span>
                <Toggle
                  label={t(`editors.${p}`)}
                  checked={on}
                  onChange={(v) => void run(p, () => (v ? window.shooty.installEditor(p) : window.shooty.removeEditor(p)))}
                />
              </div>
              <span className="addon-state">{state}</span>
              <span className="meta">{t(`editors.${p}.how`)}</span>
              {on && (
                <div className="row-actions">
                  <TextAction disabled={busy !== null} onClick={() => void run(p, () => window.shooty.installEditor(p))}>
                    {busy === p ? t("editors.installing") : older ? t("editors.update", { version: s.latest }) : t("editors.reinstall")}
                  </TextAction>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="actions">
        <TextAction disabled={busy !== null || behind.length === 0} onClick={() => void run("all", () => window.shooty.updateEditors())}>
          {busy === "all" ? t("editors.installing") : behind.length ? `${t("editors.updateAll", { count: behind.length })} ›` : t("editors.allCurrent")}
        </TextAction>
      </div>
      {error && (
        <p className="meta bad" role="alert">
          {error}
        </p>
      )}
      <div className="srow">
        <span>{t("editors.auto")}</span>
        <Toggle label={t("editors.auto")} checked={stored?.addOnsAutoUpdate ?? true} onChange={(addOnsAutoUpdate) => onChange({ addOnsAutoUpdate })} />
      </div>
      <div className="srow">
        <span>{t("editors.premiere")}</span>
        <Toggle label={t("editors.premiere")} checked={stored?.premiereXml ?? false} onChange={(premiereXml) => onChange({ premiereXml })} />
      </div>
      <p className="meta settings-hint">{t("editors.premiere.hint")}</p>
    </section>
  );
}
