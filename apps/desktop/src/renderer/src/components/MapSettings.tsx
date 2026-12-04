import { useEffect, useState } from "react";
import { MAP_DETAIL_LEVELS, type MapDetail, type MapDownloadProgress, type MapPack, type MapRegion } from "../../../shared/types";
import { formatBytes } from "../format";
import { useI18n } from "../i18n";
import { IconButton, ProgressLine, Segmented, Select, TextAction } from "../ui";

type Step =
  | { kind: "idle" }
  | { kind: "estimating" }
  | { kind: "ready"; bytes: number }
  | { kind: "downloading"; progress: MapDownloadProgress | null }
  | { kind: "error"; message: string };

/**
 * Settings › Maps: the regions on this computer, and downloading another. Nothing goes
 * online until the user asks for a size or a download; both say so.
 */
export function MapSettings({ open }: { open: boolean }) {
  const { t, locale, intlLocale } = useI18n();
  const [regions, setRegions] = useState<MapRegion[]>([]);
  const [packs, setPacks] = useState<MapPack[] | null>(null);
  const [region, setRegion] = useState("ro");
  const [detail, setDetail] = useState<MapDetail>("streets");
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const name = (r: MapRegion) => (locale === "ro" ? r.name.ro : r.name.en);

  useEffect(() => {
    void window.shooty.mapRegions().then(setRegions);
    return window.shooty.onMapProgress((progress) => setStep((s) => (s.kind === "downloading" ? { kind: "downloading", progress } : s)));
  }, []);
  useEffect(() => {
    if (open) void window.shooty.mapPacks().then(setPacks);
  }, [open]);
  // A new choice needs a new size.
  useEffect(() => {
    setStep((s) => (s.kind === "downloading" ? s : { kind: "idle" }));
  }, [region, detail]);

  const failed = (error: unknown) => {
    const message = error instanceof Error ? error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(error);
    const known: Record<string, string> = { offline: t("network.offline"), certificate: t("network.certificate"), connection: t("network.connection") };
    setStep(/abort/i.test(message) ? { kind: "idle" } : { kind: "error", message: known[message] ?? message });
  };
  const estimate = async () => {
    setStep({ kind: "estimating" });
    try {
      setStep({ kind: "ready", bytes: await window.shooty.estimateMap(region, detail) });
    } catch (error) {
      failed(error);
    }
  };
  const download = async () => {
    setStep({ kind: "downloading", progress: null });
    try {
      await window.shooty.downloadMap(region, detail);
      setPacks(await window.shooty.mapPacks());
      setStep({ kind: "idle" });
    } catch (error) {
      failed(error);
    }
  };

  const progress = step.kind === "downloading" ? step.progress : null;
  const fraction = progress?.phase === "tiles" && progress.total > 0 ? progress.done / progress.total : null;
  const busy = step.kind === "estimating" || step.kind === "downloading";

  return (
    <section className="maps">
      <h3 className="label">{t("settings.maps")}</h3>
      <p className="meta maps-hint">{t("settings.maps.hint")}</p>
      {packs && packs.length > 0 && (
        <ul className="map-packs">
          {packs.map((p) => (
            <li key={p.id}>
              <span>{name(p)}</span>
              <span className="meta num">
                {t(`settings.maps.detail.${p.detail}`)} · {formatBytes(p.bytes, intlLocale)}
              </span>
              <IconButton
                icon="x"
                size={13}
                label={t("settings.maps.delete", { region: name(p) })}
                disabled={busy}
                onClick={async () => setPacks(await window.shooty.deleteMap(p.id))}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="srow">
        <span>{t("settings.maps.region")}</span>
        <Select label={t("settings.maps.region")} value={region} onChange={setRegion} options={regions.map((r) => ({ value: r.id, label: name(r) }))} />
      </div>
      <div className="srow">
        <span>{t("settings.maps.detail")}</span>
        <Segmented<MapDetail>
          label={t("settings.maps.detail")}
          value={detail}
          onChange={setDetail}
          options={MAP_DETAIL_LEVELS.map((d) => ({ value: d, label: t(`settings.maps.detail.${d}`) }))}
        />
      </div>

      {step.kind === "downloading" ? (
        <div className="map-download" role="status" aria-live="polite">
          <ProgressLine value={fraction} />
          <div className="map-download-line">
            <span className="meta num">
              {progress?.phase === "tiles"
                ? t("settings.maps.downloading", { done: formatBytes(progress.done, intlLocale), total: formatBytes(progress.total, intlLocale) })
                : progress?.phase === "saving"
                  ? t("settings.maps.saving")
                  : t("settings.maps.reading")}
            </span>
            <TextAction onClick={() => window.shooty.cancelMapDownload()}>{t("desktop.cancel")}</TextAction>
          </div>
        </div>
      ) : (
        <div className="map-actions">
          {step.kind === "ready" ? (
            <TextAction onClick={() => void download()}>{t("settings.maps.download", { size: formatBytes(step.bytes, intlLocale) })} ›</TextAction>
          ) : (
            <TextAction disabled={step.kind === "estimating" || !regions.length} onClick={() => void estimate()}>
              {step.kind === "estimating" ? t("settings.maps.estimating") : `${t("settings.maps.size")} ›`}
            </TextAction>
          )}
          {packs?.some((p) => p.id === region) && step.kind !== "estimating" && <span className="meta">{t("settings.maps.replaces")}</span>}
        </div>
      )}
      {step.kind === "error" && (
        <p className="meta bad" role="alert">
          {t("settings.maps.failed", { message: step.message })}
        </p>
      )}
      <p className="meta maps-note">{t("settings.maps.online")}</p>
    </section>
  );
}
