import { useState, type ReactNode } from "react";
import { formatOffset } from "../format";
import { useI18n } from "../i18n";
import { Button, Modal, TextAction } from "../ui";

const DAY = 24 * 60 * 60_000;

function Dialog({ id, title, open, onClose, onSubmit, canSubmit, submit, children }: {
  id: string;
  title: string;
  open: boolean;
  onClose(): void;
  onSubmit(): void;
  canSubmit: boolean;
  submit: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Modal open={open} onClose={onClose} labelledBy={id}>
      <form
        className="add-place"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) onSubmit();
        }}
      >
        <h2 id={id} className="display">
          {title}
        </h2>
        {children}
        <div className="modal-actions">
          <TextAction onClick={onClose}>{t("desktop.cancel")}</TextAction>
          <Button variant="primary" type="submit" disabled={!canSubmit}>
            {submit}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Camera › Rename camera…: one name. */
export function CameraNameDialog({ title, initial = "", submit, onClose, onSave }: { title: string; initial?: string; submit: string; onClose(): void; onSave(name: string): void }) {
  const { t } = useI18n();
  const [name, setName] = useState(initial);
  return (
    <Dialog
      id="camera-name-title"
      title={title}
      open
      onClose={onClose}
      canSubmit={name.trim().length > 0}
      submit={submit}
      onSubmit={() => {
        onSave(name.trim());
        onClose();
      }}
    >
      <label className="field">
        <span className="field-head">{t("desktop.camera.name")}</span>
        <input
          className="text-input"
          name="camera-name"
          autoComplete="off"
          spellCheck={false}
          value={name}
          placeholder={t("desktop.camera.namePlaceholder")}
          data-autofocus
          onChange={(e) => setName(e.target.value)}
        />
      </label>
    </Dialog>
  );
}

/** "13:52", "13:52:10", "13.52" → milliseconds into the day; null when it isn't a time. */
export function parseClockTime(text: string): number | null {
  const m = /^\s*(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*$/.exec(text);
  if (!m) return null;
  const [h, min, s] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  if (h > 23 || min > 59 || s > 59) return null;
  return ((h * 60 + min) * 60 + s) * 1000;
}

/**
 * Camera › Fix the time…: the user types when this file was really taken; the difference
 * corrects the camera's clock for all its files. The nearest day is assumed, so a shot
 * just after midnight still works.
 */
export function FixTimeDialog({ fileName, shownTime, utcOffset, onClose, onFix, forFile = false }: {
  fileName: string;
  /** This one file's time (it had only the file's date), not its camera's clock. */
  forFile?: boolean;
  /** When Shooty thinks the file was taken (phone time, epoch ms). */
  shownTime: number;
  utcOffset: number;
  onClose(): void;
  /** How much later (positive) the camera's times should move back. */
  onFix(deltaMs: number): void;
}) {
  const { t, intlLocale } = useI18n();
  const [text, setText] = useState("");
  const local = shownTime + utcOffset * 60_000;
  const shown = new Intl.DateTimeFormat(intlLocale, { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" }).format(new Date(local));
  const typed = parseClockTime(text);
  let delta: number | null = null;
  if (typed !== null) {
    const dayStart = Math.floor(local / DAY) * DAY;
    delta = local - (dayStart + typed);
    if (delta > DAY / 2) delta -= DAY;
    if (delta < -DAY / 2) delta += DAY;
  }
  const bad = text.trim().length > 0 && typed === null;
  return (
    <Dialog
      id="fix-time-title"
      title={t(forFile ? "desktop.check.setTime" : "desktop.camera.fixTime")}
      open
      onClose={onClose}
      canSubmit={delta !== null && delta !== 0}
      submit={t(forFile ? "desktop.check.setTimeApply" : "desktop.camera.fixApply")}
      onSubmit={() => {
        onFix(delta!);
        onClose();
      }}
    >
      <p>{t(forFile ? "desktop.check.setTimeIntro" : "desktop.camera.fixIntro", { file: fileName, time: shown })}</p>
      <label className="field">
        <span className="field-head">{t("desktop.camera.realTime")}</span>
        <input
          className="text-input num"
          name="real-time"
          autoComplete="off"
          spellCheck={false}
          inputMode="numeric"
          value={text}
          placeholder={shown}
          aria-invalid={bad}
          aria-describedby="fix-time-hint"
          data-autofocus
          onChange={(e) => setText(e.target.value)}
        />
        <small id="fix-time-hint" className={`meta field-hint ${bad ? "bad" : delta ? "good" : ""}`} aria-live="polite">
          {bad
            ? t("desktop.camera.timeUnreadable")
            : delta === null
              ? t("desktop.camera.timeHint")
              : delta === 0
                ? t("desktop.camera.timeSame")
                : t(forFile ? (delta > 0 ? "desktop.check.movesEarlier" : "desktop.check.movesLater") : delta > 0 ? "desktop.camera.wasFast" : "desktop.camera.wasSlow", { offset: formatOffset(Math.abs(delta)).replace(/^\+/, "") })}
        </small>
      </label>
    </Dialog>
  );
}
