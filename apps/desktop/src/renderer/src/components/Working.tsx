import type { MessageKey } from "@shooty/core";
import type { Progress } from "../../../shared/types";
import { useI18n } from "../i18n";
import { ProgressBar } from "../ui";

const LABELS: Record<Progress["phase"], MessageKey> = {
  listing: "desktop.scan.listing",
  metadata: "desktop.scan.metadata",
  sync: "desktop.scan.sync",
  moving: "desktop.moving",
  undoing: "desktop.undoing",
};

export function Working({ progress, title }: { progress: Progress | null; title: string }) {
  const { t } = useI18n();
  const value = progress && progress.total > 0 ? progress.done / progress.total : null;
  return (
    <div className="working">
      <div className="pulse">
        <span />
      </div>
      <h2>{title}</h2>
      <p className="muted">{progress ? t(LABELS[progress.phase]) : "…"}</p>
      <ProgressBar value={value} />
      {progress && progress.total > 0 && (
        <p className="counter">
          {progress.done} / {progress.total}
        </p>
      )}
    </div>
  );
}
