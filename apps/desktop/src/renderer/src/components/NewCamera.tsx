import { useState } from "react";
import { useI18n } from "../i18n";
import { Button, Modal, TextAction } from "../ui";

/**
 * Names a camera the files didn't say they came from: a body with no serial, or two bodies
 * mixed up. Its files follow a clock of their own.
 */
export function NewCamera({ open, onClose, onCreate }: { open: boolean; onClose(): void; onCreate(name: string): void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const close = () => {
    setName("");
    onClose();
  };
  const create = () => {
    if (!name.trim()) return;
    onCreate(name.trim());
    close();
  };

  return (
    <Modal open={open} onClose={close} labelledBy="new-camera-title">
      <form
        className="add-place"
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <h2 id="new-camera-title" className="display">
          {t("desktop.camera.newTitle")}
        </h2>
        <label className="field">
          <span className="field-head">{t("desktop.camera.name")}</span>
          <input
            className="text-input"
            name="camera-name"
            autoComplete="off"
            spellCheck={false}
            value={name}
            placeholder={`${t("desktop.camera.namePlaceholder")}…`}
            aria-describedby="new-camera-hint"
            data-autofocus
            onChange={(e) => setName(e.target.value)}
          />
          <small id="new-camera-hint" className="meta field-hint">
            {t("desktop.camera.newHint")}
          </small>
        </label>
        <div className="modal-actions">
          <TextAction onClick={close}>{t("desktop.cancel")}</TextAction>
          <Button variant="primary" type="submit" disabled={!name.trim()}>
            {t("desktop.camera.create")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
