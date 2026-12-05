import type { MessageKey } from "@shooty/core";
import type { AvatarOptions, Progress } from "../../../shared/types";
import { DEFAULT_AVATAR } from "../avatar";
import { Buddy } from "./Buddy";
import { useI18n } from "../i18n";
import { Button, ProgressLine, Reveal } from "../ui";

const LABELS: Record<Progress["phase"], MessageKey> = {
  listing: "desktop.scan.listing",
  metadata: "desktop.scan.metadata",
  sync: "desktop.scan.sync",
  moving: "desktop.moving",
  undoing: "desktop.undoing",
};

export function Working({ progress, title, onCancel, avatar }: { progress: Progress | null; title: string; onCancel?: () => void; avatar?: AvatarOptions }) {
  const { t, intlLocale } = useI18n();
  const value = progress && progress.total > 0 ? progress.done / progress.total : null;
  const fmt = new Intl.NumberFormat(intlLocale);
  return (
    <div className="working" aria-live="polite">
      <Reveal as="h1" className="display" text={title} />
      <div className="working-count display num" aria-hidden="true">
        {progress && progress.total > 0 ? fmt.format(progress.done) : "…"}
        {progress && progress.total > 0 && <span className="of"> / {fmt.format(progress.total)}</span>}
      </div>
      <ProgressLine value={value} />
      <p className="meta">{progress ? t(LABELS[progress.phase]) : "…"}</p>
      {onCancel && <Button onClick={onCancel}>{t("desktop.scan.cancel")}</Button>}
      {/* The photographer walks along, eyes on its camera, while the files are read or moved. */}
      <aside className="buddy-aside" aria-hidden="true">
        <Buddy avatar={avatar ?? DEFAULT_AVATAR} label={t("buddy.label")} mode="working" />
      </aside>
    </div>
  );
}
