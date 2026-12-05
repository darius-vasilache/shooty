import { useEffect, useRef, useState } from "react";
import type { ScannedMedia } from "../../../shared/types";
import { IconButton, Menu, Modal, TextAction, type MenuItem } from "../ui";
import { useI18n } from "../i18n";

interface Props {
  item: ScannedMedia;
  ids: readonly string[];
  files: ReadonlyMap<string, ScannedMedia>;
  index: number;
  currentPlaceId?: string;
  places: ReadonlyArray<{ id: string; name: string }>;
  shooter?: string;
  captureTime: number;
  utcOffset: number;
  onClose(): void;
  onNavigate(id: string): void;
  onMove(placeId: string): void;
}

export function PhotoViewer({
  item,
  ids,
  files,
  index,
  currentPlaceId,
  places,
  shooter,
  captureTime,
  utcOffset,
  onClose,
  onNavigate,
  onMove,
}: Props) {
  const { t, intlLocale } = useI18n();
  const fullSrc = window.shooty.photoUrl(item.id);
  const [imageSrc, setImageSrc] = useState(fullSrc);
  const [failed, setFailed] = useState(false);
  // The viewer stays open across photos (the strip keeps its scroll); only the picture resets.
  useEffect(() => {
    setImageSrc(fullSrc);
    setFailed(false);
  }, [fullSrc]);
  const currentThumb = useRef<HTMLButtonElement>(null);
  const date = new Intl.DateTimeFormat(intlLocale, {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(captureTime + utcOffset * 60_000));
  const number = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 });
  const metadata: Array<[string, string | undefined]> = [
    [t("desktop.photo.camera"), item.cameraLabel || t("desktop.camera.unknown")],
    [t("desktop.photo.lens"), item.photo?.lens],
    [t("desktop.photo.aperture"), item.photo?.aperture ? `f/${number.format(item.photo.aperture)}` : undefined],
    [t("desktop.photo.shutter"), item.photo?.exposureTime ? formatExposure(item.photo.exposureTime, number) : undefined],
    [t("desktop.photo.iso"), item.photo?.iso ? number.format(item.photo.iso) : undefined],
    [t("desktop.photo.time"), date],
    [t("desktop.photo.shooter"), shooter],
  ];
  const visibleMetadata = metadata.filter((entry): entry is [string, string] => Boolean(entry[1]));
  // The strip scrolls; it holds a wide window around the current photo (all of them, up to a few hundred).
  // Its window only shifts when the photo gets near an edge, so the strip doesn't jump.
  const STRIP = 400;
  const [stripStart, setStripStart] = useState(() => Math.max(0, Math.min(index - STRIP / 2, ids.length - STRIP)));
  useEffect(() => {
    if (index < stripStart + 20 || index > stripStart + STRIP - 20) setStripStart(Math.max(0, Math.min(index - STRIP / 2, ids.length - STRIP)));
  }, [index, stripStart, ids.length]);
  const visibleIds = ids.slice(stripStart, stripStart + STRIP);
  const destinations = places.filter((place) => place.id !== currentPlaceId);
  const previous = ids[index - 1];
  const next = ids[index + 1];
  const moveItems: MenuItem[] = destinations.map((place) => ({
    label: place.name,
    onSelect: () => onMove(place.id),
  }));

  useEffect(() => {
    currentThumb.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [item.id]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable=true]")) return;
    const next = event.key === "ArrowRight" ? ids[index + 1] : event.key === "ArrowLeft" ? ids[index - 1] : undefined;
    if (next) {
      event.preventDefault();
      onNavigate(next);
    }
  };

  return (
    <Modal open onClose={onClose} labelledBy="photo-viewer-title" className="photo-viewer-modal">
      <div className="photo-viewer" onKeyDown={onKeyDown}>
        <header className="photo-viewer-head">
          <div className="photo-viewer-title">
            <h2 className="label" id="photo-viewer-title" title={item.fileName}>{item.fileName}</h2>
            <span className="meta num">{new Intl.NumberFormat(intlLocale).format(index + 1)} / {new Intl.NumberFormat(intlLocale).format(ids.length)}</span>
          </div>
          <div className="photo-viewer-actions">
            {destinations.length > 0 ? (
              <Menu
                className="typed photo-move"
                label={t("desktop.photo.move")}
                backLabel={t("desktop.menu.back")}
                trigger={<>{t("desktop.photo.move")} ›</>}
                items={moveItems}
              />
            ) : (
              <span className="meta">{t("desktop.photo.noPlaces")}</span>
            )}
            <IconButton icon="x" label={t("desktop.photo.close")} onClick={onClose} />
          </div>
        </header>

        <div className="photo-canvas">
          {!failed ? (
            <img
              className="photo-image"
              src={imageSrc}
              alt={item.fileName}
              draggable={false}
              onError={() => {
                if (imageSrc === fullSrc) setImageSrc(window.shooty.thumbnailUrl(item.id));
                else setFailed(true);
              }}
            />
          ) : (
            <p className="meta photo-unavailable">{t("desktop.photo.unavailable")}</p>
          )}
          <TextAction
            className="photo-nav previous"
            aria-label={t("desktop.photo.previous")}
            title={t("desktop.photo.previous")}
            disabled={!previous}
            onClick={() => previous && onNavigate(previous)}
          >
            ‹
          </TextAction>
          <TextAction
            className="photo-nav next"
            aria-label={t("desktop.photo.next")}
            title={t("desktop.photo.next")}
            disabled={!next}
            onClick={() => next && onNavigate(next)}
          >
            ›
          </TextAction>
        </div>

        <div className="photo-metadata" role="group" aria-label={t("desktop.photo.details")}>
          {visibleMetadata.map(([label, value]) => (
            <span key={label}>
              <small>{label}</small>
              {value}
            </span>
          ))}
        </div>

        <div
          className="photo-filmstrip"
          role="group"
          aria-label={t("desktop.photo.filmstrip")}
          // A mouse wheel scrolls the strip sideways.
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
          }}
        >
          {visibleIds.map((id) => {
            const active = id === item.id;
            const media = files.get(id);
            return (
              <button
                key={id}
                ref={active ? currentThumb : undefined}
                className={`photo-frame ${active ? "current" : ""}`}
                type="button"
                aria-label={media?.fileName ?? id}
                aria-current={active ? "true" : undefined}
                onClick={() => onNavigate(id)}
              >
                <img src={window.shooty.thumbnailUrl(id)} alt="" loading="lazy" />
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

function formatExposure(seconds: number, number: Intl.NumberFormat): string {
  if (seconds < 1) return `1/${Math.round(1 / seconds)} s`;
  return `${number.format(seconds)} s`;
}
