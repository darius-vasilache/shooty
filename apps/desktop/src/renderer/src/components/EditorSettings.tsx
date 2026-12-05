import { useEffect, useState } from "react";
import type { AppSettings, EditorStatus } from "../../../shared/types";
import { useI18n } from "../i18n";
import { TextAction, Toggle } from "../ui";

const PROGRAMS = ["resolve", "lightroom"] as const;

/**
 * Settings › Sessions › Editing programs: Shooty's script in DaVinci Resolve and its plugin in
 * Lightroom Classic (both bring a sorted session in with a bin / collection per place), and the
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

  return (
    <section className="editors">
      <h3 className="label">{t("editors")}</h3>
      <p className="meta settings-hint">{t("editors.hint")}</p>
      <ul className="event-type-list">
        {PROGRAMS.filter((p) => status?.[p].available).map((p) => {
          const s = status![p];
          return (
            <li key={p}>
              <div className="event-type-text">
                <span>{t(`editors.${p}`)}</span>
                <span className="meta">
                  {s.installed ? t("editors.installed") : s.found ? t("editors.notInstalled") : t("editors.notFound")} · {t(`editors.${p}.how`)}
                </span>
              </div>
              <div className="row-actions">
                <TextAction
                  disabled={busy !== null}
                  onClick={async () => {
                    setBusy(p);
                    setError("");
                    try {
                      setStatus(await window.shooty.installEditor(p));
                    } catch (e) {
                      setError(e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(e));
                    } finally {
                      setBusy(null);
                    }
                  }}
                >
                  {busy === p ? t("editors.installing") : s.installed ? t("editors.reinstall") : t("editors.install")}
                </TextAction>
              </div>
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="meta bad" role="alert">
          {error}
        </p>
      )}
      <div className="srow">
        <span>{t("editors.premiere")}</span>
        <Toggle label={t("editors.premiere")} checked={stored?.premiereXml ?? false} onChange={(premiereXml) => onChange({ premiereXml })} />
      </div>
      <p className="meta settings-hint">{t("editors.premiere.hint")}</p>
    </section>
  );
}
