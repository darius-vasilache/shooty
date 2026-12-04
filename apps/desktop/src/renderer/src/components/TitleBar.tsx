import { useI18n } from "../i18n";
import { IconButton } from "../ui";

export type Step = "setup" | "review" | "done";

export function TitleBar({ step, onSettings }: { step: Step; onSettings(): void }) {
  const { t } = useI18n();
  const steps: Array<{ id: Step; label: string }> = [
    { id: "setup", label: t("desktop.step.setup") },
    { id: "review", label: t("desktop.step.review") },
    { id: "done", label: t("desktop.step.done") },
  ];
  const current = steps.findIndex((s) => s.id === step);
  return (
    <header className="titlebar">
      <div className="brand">
        <span className="rec-dot" aria-hidden="true" />
        <span className="label" translate="no">
          Shooty
        </span>
      </div>
      <ol className="steps" aria-label={t("desktop.step.setup")}>
        {steps.map((s, i) => (
          <li key={s.id} className={i < current ? "past" : i === current ? "current" : ""} aria-current={i === current ? "step" : undefined}>
            <span className="label idx">{String(i + 1).padStart(2, "0")}</span>
            <span className="label">{s.label}</span>
          </li>
        ))}
      </ol>
      <div className="chrome">
        <IconButton icon="gear" label={t("settings.open")} onClick={onSettings} />
      </div>
    </header>
  );
}
