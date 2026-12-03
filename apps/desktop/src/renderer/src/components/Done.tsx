import type { ApplyResult, UndoResult } from "../../../shared/types";
import { useI18n } from "../i18n";
import { Button, Icon } from "../ui";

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
  const { t } = useI18n();
  return (
    <div className="done">
      <div className={`done-badge ${undo ? "undone" : ""}`}>
        <Icon name={undo ? "undo" : "check"} size={34} />
      </div>
      <h1>{undo ? t("desktop.done.undone") : t("desktop.done.title")}</h1>
      {!undo && (
        <>
          <p className="lede">
            {t("desktop.done.summary", {
              files: t("count.files", { count: result.moved }),
              places: t("count.places", { count: groups }),
            })}
          </p>
          {result.gpsWritten > 0 && (
            <p className="muted">
              <Icon name="pin" size={13} /> {t("desktop.done.gps", { count: result.gpsWritten })}
            </p>
          )}
        </>
      )}
      {result.failed.length > 0 && !undo && (
        <details className="failures">
          <summary>{t("desktop.done.failed", { count: result.failed.length })}</summary>
          <ul>
            {result.failed.map((f) => (
              <li key={f.fileName}>
                <strong>{f.fileName}</strong> — {f.message}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="done-actions">
        {!undo && (
          <>
            <Button variant="primary" icon="folder" onClick={() => void window.shooty.reveal(result.destination)}>
              {t("desktop.done.reveal")}
            </Button>
            <Button icon="undo" onClick={onUndo}>
              {t("desktop.done.undo")}
            </Button>
          </>
        )}
        <Button variant="ghost" onClick={onNew}>
          {t("desktop.done.new")}
        </Button>
      </div>
    </div>
  );
}
