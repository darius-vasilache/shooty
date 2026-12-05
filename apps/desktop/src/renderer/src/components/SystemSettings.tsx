import { useEffect, useState } from "react";
import type { AppInfo, AppSettings, EditorStatus, UpdateState } from "../../../shared/types";
import { outdated } from "./EditorSettings";
import { useI18n } from "../i18n";
import { ProgressLine, TextAction, Toggle } from "../ui";

/** Settings › Performance: drawing with the graphics card, which applies after a restart. */
export function PerformanceSettings({ stored, info, onChange }: { stored: AppSettings | null; info: AppInfo | null; onChange(patch: Partial<AppSettings>): void }) {
  const { t } = useI18n();
  const wanted = stored?.hardwareAcceleration ?? true;
  const pending = info !== null && stored !== null && wanted !== info.hardwareAcceleration;
  return (
    <section>
      <h3 className="label">{t("settings.performance")}</h3>
      <div className="srow">
        <span>{t("settings.hardware")}</span>
        <Toggle label={t("settings.hardware")} checked={wanted} onChange={(v) => onChange({ hardwareAcceleration: v })} />
      </div>
      <p className="meta settings-hint">{t("settings.hardware.hint")}</p>
      {pending && (
        <div className="actions settings-restart" role="status">
          <span className="meta">{t("settings.restartNeeded")}</span>
          <TextAction onClick={() => void window.shooty.relaunch()}>{t("settings.restart")} ›</TextAction>
        </div>
      )}
    </section>
  );
}

/** What the updater is doing, in a line. */
export function updateLine(state: UpdateState, t: ReturnType<typeof useI18n>["t"]): string {
  switch (state.status) {
    case "checking":
      return t("settings.updates.checking");
    case "latest":
      return t("settings.updates.latest", { version: state.version });
    case "available":
      return t("settings.updates.available", { version: state.latest ?? "" });
    case "downloading":
      return t("settings.updates.downloading", { version: state.latest ?? "", percent: state.percent ?? 0 });
    case "ready":
      return t("settings.updates.ready", { version: state.latest ?? "" });
    case "error":
      return state.message === "rate-limit"
        ? t("settings.updates.rateLimit")
        : state.message === "offline"
          ? t("network.offline")
          : state.message === "certificate"
            ? t("network.certificate")
            : state.message === "connection"
              ? t("network.connection")
              : t("settings.updates.error", { message: state.message ?? "" });
    default:
      return t("settings.updates.current", { version: state.version });
  }
}

/** Settings › Updates: the version, a check on demand, and the automatic check at startup. */
export function UpdateSettings({ stored, onChange }: { stored: AppSettings | null; onChange(patch: Partial<AppSettings>): void }) {
  const { t } = useI18n();
  const [state, setState] = useState<UpdateState | null>(null);
  // The add-ons in editing programs, each with its own version: checked and updated along with the app.
  const [addOns, setAddOns] = useState<EditorStatus | null>(null);
  useEffect(() => {
    void window.shooty.updateState().then(setState);
    void window.shooty.editorStatus().then(setAddOns);
    return window.shooty.onUpdateState(setState);
  }, []);
  const installed = addOns ? (["resolve", "lightroom"] as const).filter((p) => addOns[p].enabled && addOns[p].installed) : [];
  const behind = outdated(addOns);
  if (!state) return null;
  const busy = state.status === "checking" || state.status === "downloading";
  return (
    <section className="updates">
      <h3 className="label">{t("settings.updates")}</h3>
      <p className={`updates-line ${state.status === "error" ? "bad" : ""}`} role="status" aria-live="polite">
        {updateLine(state, t)}
      </p>
      {state.status === "downloading" && <ProgressLine value={(state.percent ?? 0) / 100} />}
      {installed.length > 0 && (
        <p className="meta settings-hint">
          {t("settings.updates.addOns", { list: installed.map((p) => `${t(`editors.${p}`)} ${addOns![p].installed}`).join(" · ") })}
          {behind.length > 0 ? ` · ${t("settings.updates.addOnsBehind", { count: behind.length })}` : ""}
        </p>
      )}
      <div className="actions">
        {state.status === "ready" ? (
          <TextAction onClick={() => void window.shooty.installUpdate()}>{t("settings.updates.install")} ›</TextAction>
        ) : state.status === "available" ? (
          <TextAction onClick={() => void window.shooty.installUpdate()}>{t("settings.updates.download")} ›</TextAction>
        ) : (
          <TextAction
            disabled={busy}
            onClick={() => {
              // One check for everything: the app, and the add-ons it carries.
              void window.shooty.checkForUpdates();
              void window.shooty.updateEditors().then(setAddOns);
            }}
          >
            {t("settings.updates.check")} ›
          </TextAction>
        )}
      </div>
      <div className="srow">
        <span>{t("settings.updates.auto")}</span>
        <Toggle label={t("settings.updates.auto")} checked={stored?.checkForUpdates ?? true} onChange={(v) => onChange({ checkForUpdates: v })} />
      </div>
      <p className="meta settings-hint">{t("settings.updates.hint")}</p>
    </section>
  );
}
