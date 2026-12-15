import { parseCoordinates, type LatLon } from "@shooty/core";
import { useState } from "react";
import { useI18n } from "../i18n";
import { Button, Modal, Slider, TextAction } from "../ui";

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

/** "44.426800, 26.102500": what the position field reads back. */
const typedPosition = ({ lat, lon }: LatLon) => `${lat.toFixed(6)}, ${lon.toFixed(6)}`;

/**
 * A place added during review: a name, and optionally where it is (coordinates or a pasted map link).
 * With `setFor`, the same dialog sets the location of files: the position is required, the name optional.
 */
export function AddPlace({
  open,
  onClose,
  onAdd,
  defaultRadius,
  setFor,
  initial,
}: {
  open: boolean;
  onClose(): void;
  onAdd(place: NewPlace): void;
  defaultRadius: number;
  /** How many files get this location. */
  setFor?: number;
  /** Their current position, to start from. */
  initial?: LatLon;
}) {
  const { t, intlLocale } = useI18n();
  const setting = setFor !== undefined;
  const [name, setName] = useState("");
  const [where, setWhere] = useState(() => (initial ? typedPosition(initial) : ""));
  const [radius, setRadius] = useState(defaultRadius);
  const position = parseCoordinates(where);
  const unreadable = where.trim().length > 0 && !position;
  const canAdd = setting ? Boolean(position) : name.trim().length > 0 && !unreadable;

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
        className="add-place"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <h2 id="add-place-title" className="display">
          {setting ? t("desktop.location.title", { count: setFor }) : t("desktop.place.new")}
        </h2>
        {!setting && <NameField value={name} onChange={setName} label={t("desktop.place.name")} autoFocus />}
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
            {...(setting ? { "data-autofocus": true } : {})}
            onChange={(e) => setWhere(e.target.value)}
          />
          <small id="place-where-hint" className={`meta field-hint ${unreadable ? "bad" : position ? "good" : ""}`} aria-live="polite">
            {unreadable
              ? t("desktop.place.notFound")
              : position
                ? t("desktop.place.found", { position: formatPosition(position, intlLocale) })
                : t(setting ? "desktop.location.whereHint" : "desktop.place.whereHint")}
          </small>
        </label>
        {setting && <NameField value={name} onChange={setName} label={t("desktop.location.name")} hint={t("desktop.location.nameHint")} />}
        {position && (
          <div className="field">
            <div className="field-head">
              <span>{t("desktop.options.radius")}</span>
              <span className="value num">{new Intl.NumberFormat(intlLocale).format(radius)} m</span>
            </div>
            <Slider label={t("desktop.options.radius")} min={50} max={1000} step={25} value={radius} minLabel="50 m" maxLabel="1 km" onChange={setRadius} />
          </div>
        )}
        <p className="meta">{t("desktop.place.mapSoon")}</p>
        <div className="modal-actions">
          <TextAction onClick={close}>{t("desktop.cancel")}</TextAction>
          <Button variant="primary" type="submit" disabled={!canAdd}>
            {setting ? t("desktop.location.apply") : t("desktop.place.add")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function NameField({ value, onChange, label, hint, autoFocus = false }: { value: string; onChange(value: string): void; label: string; hint?: string; autoFocus?: boolean }) {
  return (
    <label className="field">
      <span className="field-head">{label}</span>
      <input
        className="text-input"
        name="place-name"
        autoComplete="off"
        spellCheck={false}
        value={value}
        {...(autoFocus ? { "data-autofocus": true } : {})}
        {...(hint ? { "aria-describedby": "place-name-hint" } : {})}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && (
        <small id="place-name-hint" className="meta field-hint">
          {hint}
        </small>
      )}
    </label>
  );
}
