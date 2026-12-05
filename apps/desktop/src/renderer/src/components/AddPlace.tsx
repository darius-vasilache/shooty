import { parseCoordinates, type LatLon } from "@shooty/core";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "../i18n";
import { Button, Modal, Slider, TextAction } from "../ui";
import { MapPicker } from "./MapPicker";

export interface NewPlace {
  name: string;
  position?: LatLon;
  radiusMeters: number;
}

/** "44,4268 N · 26,1025 E" */
export function formatPosition({ lat, lon }: LatLon, locale: string): string {
  const fmt = new Intl.NumberFormat(locale, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return `${fmt.format(Math.abs(lat))} ${lat < 0 ? "S" : "N"} · ${fmt.format(Math.abs(lon))} ${lon < 0 ? "W" : "E"}`;
}

/** A place added during review: a name, and optionally where it is (coordinates or a pasted map link). */
export function AddPlace({
  open,
  onClose,
  onAdd,
  defaultRadius,
  locating = false,
  initial,
}: {
  open: boolean;
  onClose(): void;
  onAdd(place: NewPlace): void;
  defaultRadius: number;
  locating?: boolean;
  /** An existing place whose position is being set: its name, and where it is now if known. */
  initial?: NewPlace;
}) {
  const { t, intlLocale } = useI18n();
  const [name, setName] = useState("");
  const [where, setWhere] = useState("");
  const [radius, setRadius] = useState(defaultRadius);
  useEffect(() => {
    if (!open || !initial) return;
    setName(initial.name);
    setWhere(initial.position ? `${initial.position.lat.toFixed(6)}, ${initial.position.lon.toFixed(6)}` : "");
    setRadius(initial.radiusMeters);
    // Only when it opens: typing must not be reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const position = useMemo(() => parseCoordinates(where), [where]);
  const unreadable = where.trim().length > 0 && !position;
  const canAdd = name.trim().length > 0 && !unreadable && (!locating || !!position);

  const close = () => {
    setName("");
    setWhere("");
    setRadius(defaultRadius);
    onClose();
  };
  const add = () => {
    if (!canAdd) return;
    onAdd({ name: name.trim(), ...(position ? { position } : {}), radiusMeters: radius });
    close();
  };

  return (
    <Modal open={open} onClose={close} labelledBy="add-place-title">
      <form
        className="add-place with-map"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <h2 id="add-place-title" className="display">
          {t(locating ? "desktop.location.manual" : "desktop.place.new")}
        </h2>
        <label className="field">
          <span className="field-head">{t("desktop.place.name")}</span>
          <input className="text-input" name="place-name" autoComplete="off" spellCheck={false} value={name} data-autofocus onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-head">{t("desktop.place.where")}</span>
          <input
            className="text-input"
            name="place-position"
            autoComplete="off"
            spellCheck={false}
            inputMode="url"
            value={where}
            aria-invalid={unreadable}
            aria-describedby="place-where-hint"
            placeholder="44.4268, 26.1025…"
            onChange={(e) => setWhere(e.target.value)}
          />
          <small id="place-where-hint" className={`meta field-hint ${unreadable ? "bad" : position ? "good" : ""}`} aria-live="polite">
            {unreadable
              ? t("desktop.place.notFound")
              : position
                ? t("desktop.place.found", { position: formatPosition(position, intlLocale) })
                : t(locating ? "desktop.location.whereHint" : "desktop.place.whereHint")}
          </small>
        </label>
        {position && (
          <div className="field">
            <div className="field-head">
              <span>{t("desktop.options.radius")}</span>
              <span className="value num">{new Intl.NumberFormat(intlLocale).format(radius)} m</span>
            </div>
            <Slider label={t("desktop.options.radius")} min={50} max={1000} step={25} value={radius} minLabel="50 m" maxLabel="1 km" onChange={setRadius} />
          </div>
        )}
        <MapPicker position={position} radiusMeters={radius} onPick={(p) => setWhere(`${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`)} />
        <div className="modal-actions">
          <TextAction onClick={close}>{t("desktop.cancel")}</TextAction>
          <Button variant="primary" type="submit" disabled={!canAdd}>
            {t(locating ? "desktop.location.apply" : "desktop.place.add")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
