import type { ApplyResult, AvatarOptions, UndoResult } from "../../../shared/types";
import { DEFAULT_AVATAR } from "../avatar";
import { Buddy } from "./Buddy";
import { useI18n } from "../i18n";
import { Button, Reveal, TextAction, useCountUp } from "../ui";
import { useEffect, useState } from "react";

export function Done({
  result,
  groups,
  undo,
  onUndo,
  onNew,
  avatar,
}: {
  result: ApplyResult;
  groups: number;
  undo: UndoResult | null;
  onUndo(): void;
  onNew(): void;
  avatar?: AvatarOptions;
}) {
  const { t, intlLocale } = useI18n();
  const fmt = new Intl.NumberFormat(intlLocale);
  const files = useCountUp(result.moved);
  const places = useCountUp(groups);
  const [exported, setExported] = useState<"premiere" | "resolve" | "lightroom" | "failed" | null>(null);
  // Which programs to offer: Resolve and Lightroom Classic where they're on this computer, Premiere if asked for.
  const [programs, setPrograms] = useState<Array<"resolve" | "lightroom">>([]);
  const [premiere, setPremiere] = useState(false);
  useEffect(() => {
    void window.shooty.editorStatus().then((s) => setPrograms((["resolve", "lightroom"] as const).filter((p) => s[p].enabled && (s[p].found || s[p].installed))));
    void window.shooty.getSettings().then((s) => setPremiere(s.premiereXml));
  }, []);
  const send = async (program: "resolve" | "lightroom") => {
    try {
      if (await window.shooty.sendToEditor(result.journalPath, program)) setExported(program);
    } catch {
      setExported("failed");
    }
  };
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
        {!undo &&
          result.moved > 0 &&
          programs.map((p) => (
            <TextAction key={p} onClick={() => void send(p)}>
              {t(`desktop.done.send.${p}`)} ›
            </TextAction>
          ))}
        {!undo && result.moved > 0 && premiere && (
          <TextAction
            onClick={async () => {
              try {
                if (await window.shooty.exportPremiere(result.journalPath)) setExported("premiere");
              } catch {
                setExported("failed");
              }
            }}
          >
            {t("desktop.done.premiere")} ›
          </TextAction>
        )}
        {!undo && <TextAction onClick={onUndo}>{t("desktop.done.undo")} ›</TextAction>}
        <TextAction onClick={onNew}>{t("desktop.done.new")} ›</TextAction>
      </div>
      {exported && (
        <p className={`meta done-note ${exported === "failed" ? "bad" : ""}`} role="status">
          {exported === "failed" ? t("desktop.done.exportFailed") : t(`desktop.done.sent.${exported}`)}
        </p>
      )}
      {/* Done: the photographer cheers (and just waits after an undo). */}
      <aside className="buddy-aside" aria-hidden="true">
        <Buddy avatar={avatar ?? DEFAULT_AVATAR} label={t("buddy.label")} mode={undo ? "idle" : "happy"} />
      </aside>
    </div>
  );
}
