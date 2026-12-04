import { LOCALE_NAMES, LOCALES, type LocalePreference } from "@shooty/core";
import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import { usePrefs } from "../prefs";
import { IconButton, Reveal, Segmented, TextAction, useDialog } from "../ui";

/** The settings sheet: slides in from the right, Esc or the scrim closes it. */
export function Settings({ open, onClose }: { open: boolean; onClose(): void }) {
  const { t, preference, setPreference } = useI18n();
  const { motion, setMotion } = usePrefs();
  const ref = useDialog(open, onClose);
  const [version, setVersion] = useState("");

  useEffect(() => {
    void window.shooty.appInfo().then((info) => setVersion(info.version));
  }, []);

  return (
    <div className={`sheet-layer ${open ? "open" : ""}`} aria-hidden={!open} inert={!open}>
      <div className="scrim" onClick={onClose} />
      <aside className="sheet" role="dialog" aria-modal="true" aria-label={t("settings.title")} ref={ref}>
        <div className="sheet-head">
          {open ? <Reveal as="h2" className="display" text={t("settings.title")} /> : <h2 className="display">{t("settings.title")}</h2>}
          <IconButton icon="x" label={t("settings.close")} onClick={onClose} data-autofocus />
        </div>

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

        <section className="about">
          <h3 className="label">{t("settings.about")}</h3>
          <div className="display about-name" translate="no">
            Shooty {version}
          </div>
          <p>{t("settings.about.line")}</p>
          <TextAction onClick={() => void window.shooty.openReleases()}>{t("settings.about.releases")} ›</TextAction>
          <TextAction onClick={() => void window.shooty.openLogs()}>{t("settings.about.logs")} ›</TextAction>
          <div className="made">
            <span className="flag" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="label">{t("app.madeIn").replace(/\s*🇷🇴/u, "")}</span>
          </div>
        </section>
      </aside>
    </div>
  );
}
