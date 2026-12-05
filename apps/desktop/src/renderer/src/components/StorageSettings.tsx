import { useEffect, useState } from "react";
import type { StorageFolder, StorageName } from "../../../shared/types";
import { formatBytes } from "../format";
import { useI18n } from "../i18n";
import { TextAction } from "../ui";

/**
 * Settings › Advanced › Storage: every folder Shooty writes to, with its size. Each can be
 * opened, moved (its files go along) or put back in the app's folder; or move them all at once.
 */
export function StorageSettings({ open }: { open: boolean }) {
  const { t, intlLocale } = useI18n();
  const [appFolder, setAppFolder] = useState("");
  const [folders, setFolders] = useState<StorageFolder[] | null>(null);
  const [busy, setBusy] = useState<StorageName | "all" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    void window.shooty.storageFolders().then((s) => {
      setAppFolder(s.appFolder);
      setFolders(s.folders);
    });
  }, [open]);

  const run = async (key: StorageName | "all", task: () => Promise<StorageFolder[] | null>) => {
    setBusy(key);
    setError("");
    try {
      const next = await task();
      if (next) setFolders(next);
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="storage">
      <h3 className="label">{t("settings.storage")}</h3>
      <p className="meta settings-hint">{t("settings.storage.hint")}</p>
      <div className="storage-app">
        <span className="meta path" title={appFolder}>
          {appFolder}
        </span>
        <TextAction onClick={() => void window.shooty.openStorage("app")}>{t("settings.storage.open")} ›</TextAction>
      </div>
      <ul className="storage-list">
        {(folders ?? []).map((f) => (
          <li key={f.name}>
            <div className="storage-text">
              <span>{t(`settings.storage.${f.name}`)}</span>
              <span className="meta num">
                {formatBytes(f.bytes, intlLocale)}
                {f.isDefault ? "" : ` · ${t("settings.storage.custom")}`}
              </span>
              <span className="meta path" title={f.path}>
                {f.path}
              </span>
            </div>
            <div className="row-actions">
              <TextAction onClick={() => void window.shooty.openStorage(f.name)}>{t("settings.storage.open")}</TextAction>
              <TextAction disabled={busy !== null} onClick={() => void run(f.name, () => window.shooty.moveStorage(f.name))}>
                {busy === f.name ? t("settings.storage.moving") : t("settings.storage.move")}
              </TextAction>
              {!f.isDefault && (
                <TextAction disabled={busy !== null} onClick={() => void run(f.name, () => window.shooty.resetStorage(f.name))}>
                  {t("settings.storage.reset")}
                </TextAction>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="actions">
        <TextAction disabled={busy !== null} onClick={() => void run("all", () => window.shooty.moveAllStorage())}>
          {busy === "all" ? t("settings.storage.moving") : `${t("settings.storage.moveAll")} ›`}
        </TextAction>
      </div>
      {error && (
        <p className="meta bad" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
