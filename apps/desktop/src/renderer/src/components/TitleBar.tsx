import { LOCALE_NAMES, LOCALES, type LocalePreference } from "@shooty/core";
import { useI18n } from "../i18n";
import { Icon } from "../ui";

export type Step = "setup" | "review" | "done";

export function TitleBar({ step }: { step: Step }) {
  const { t, preference, setPreference } = useI18n();
  const steps: Array<{ id: Step; label: string }> = [
    { id: "setup", label: t("desktop.step.setup") },
    { id: "review", label: t("desktop.step.review") },
    { id: "done", label: t("desktop.step.done") },
  ];
  const current = steps.findIndex((s) => s.id === step);
  return (
    <header className="titlebar">
      <div className="brand">
        <span className="brand-mark">
          <Icon name="pin" size={14} />
        </span>
        Shooty
      </div>
      <nav className="steps" aria-label="Progress">
        {steps.map((s, i) => (
          <div key={s.id} className={`step ${i < current ? "past" : ""} ${i === current ? "current" : ""}`}>
            <span className="step-dot">{i < current ? <Icon name="check" size={11} /> : i + 1}</span>
            {s.label}
          </div>
        ))}
      </nav>
      <label className="lang">
        <Icon name="globe" size={14} />
        <select value={preference} onChange={(e) => setPreference(e.target.value as LocalePreference)}>
          <option value="system">{t("settings.language.system")}</option>
          {LOCALES.map((l) => (
            <option key={l} value={l}>
              {LOCALE_NAMES[l]}
            </option>
          ))}
        </select>
      </label>
    </header>
  );
}
