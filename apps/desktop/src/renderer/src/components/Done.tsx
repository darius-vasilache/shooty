import type { ApplyResult, UndoResult } from "../../../shared/types";
import { useI18n } from "../i18n";
import { Button, Reveal, TextAction, useCountUp } from "../ui";

export function Done({
  result,
  groups,
  undo,
  onUndo,
  onNew,
}: {
  result: ApplyResult;
  groups: number;
  undo: UndoResult | null;
  onUndo(): void;
  onNew(): void;
}) {
  const { t, intlLocale } = useI18n();
  const fmt = new Intl.NumberFormat(intlLocale);
  const files = useCountUp(result.moved);
  const places = useCountUp(groups);
  return (
    <div className="done">
      <Reveal as="h1" className="display" text={undo ? t("desktop.done.undone") : t("desktop.done.title")} />
      {!undo && (
        <dl className="stats rise" style={{ ["--d" as string]: "240ms" }}>
          <div>
            <dt className="label">{t("desktop.done.files")}</dt>
            <dd className="display num">{fmt.format(files)}</dd>
          </div>
          <div>
            <dt className="label">{t("desktop.done.places")}</dt>
            <dd className="display num">{fmt.format(places)}</dd>
          </div>
        </dl>
      )}
      {!undo && result.gpsWritten > 0 && <p className="meta rise">{t("desktop.done.gps", { count: result.gpsWritten })}</p>}
      {!undo && (result.marked ?? 0) > 0 && <p className="meta rise">{t("desktop.done.marked", { count: result.marked! })}</p>}
      {result.failed.length > 0 && !undo && (
        <details className="failures">
          <summary>
            <span className="rec" aria-hidden="true" />
            {t("desktop.done.failed", { count: result.failed.length })}
          </summary>
          <ul>
            {result.failed.map((f) => (
              <li key={f.fileName}>
                <strong>{f.fileName}</strong> {f.message}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="done-actions rise" style={{ ["--d" as string]: "360ms" }}>
        {!undo && (
          <Button variant="primary" onClick={() => void window.shooty.reveal(result.destination)}>
            {t("desktop.done.reveal")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        )}
        {!undo && <TextAction onClick={onUndo}>{t("desktop.done.undo")} ›</TextAction>}
        <TextAction onClick={onNew}>{t("desktop.done.new")} ›</TextAction>
      </div>
    </div>
  );
}
