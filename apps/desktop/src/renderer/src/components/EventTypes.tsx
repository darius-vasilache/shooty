import { builtInPresets, isValidTemplate, parseCoordinates, renderPathTemplate, TEMPLATE_TOKENS, type EventPreset } from "@shooty/core";
import { useState } from "react";
import type { AppSettings } from "../../../shared/types";
import { useI18n } from "../i18n";
import { Button, IconButton, Modal, Segmented, Slider, TextAction, Toggle } from "../ui";
import { SAMPLE, TemplateField } from "./SessionDefaults";

const newId = () => `custom-${crypto.randomUUID().slice(0, 8)}`;

/**
 * Settings › Sessions › Event types: Shooty's own (copy them to change them) and the user's,
 * each with its usual places, grouping and folder layout. Picked on the first screen; shared
 * as `.shooty-preset` files.
 */
export function EventTypes({ stored, onChange }: { stored: AppSettings | null; onChange(eventTypes: EventPreset[]): void }) {
  const { t, locale } = useI18n();
  const [editing, setEditing] = useState<EventPreset | null>(null);
  const [error, setError] = useState("");
  if (!stored) return null;
  const mine = stored.eventTypes;
  const all = [...builtInPresets(locale), ...mine];
  const save = (preset: EventPreset) => onChange(mine.some((e) => e.id === preset.id) ? mine.map((e) => (e.id === preset.id ? preset : e)) : [...mine, preset]);
  const copy = (preset: EventPreset): EventPreset => ({ ...preset, id: newId(), name: t("eventTypes.copyOf", { name: preset.name }), builtIn: false });

  return (
    <section className="event-types">
      <h3 className="label">{t("eventTypes")}</h3>
      <p className="meta settings-hint">{t("eventTypes.hint")}</p>
      <ul className="event-type-list">
        {all.map((e) => (
          <li key={e.id}>
            <div className="event-type-text">
              <span>{e.name}</span>
              <span className="meta num">
                {[e.builtIn ? t("eventTypes.builtIn") : "", e.places.length ? t("eventTypes.places", { count: e.places.length }) : "", e.output.template ?? ""].filter(Boolean).join(" · ")}
              </span>
            </div>
            <div className="row-actions">
              {!e.builtIn && <TextAction onClick={() => setEditing(e)}>{t("eventTypes.edit")}</TextAction>}
              <TextAction onClick={() => setEditing(copy(e))}>{t("eventTypes.duplicate")}</TextAction>
              <TextAction onClick={() => void window.shooty.exportEventType(e)}>{t("eventTypes.export")}</TextAction>
              {!e.builtIn && <TextAction onClick={() => onChange(mine.filter((x) => x.id !== e.id))}>{t("eventTypes.delete")}</TextAction>}
            </div>
          </li>
        ))}
      </ul>
      <div className="actions">
        <TextAction
          onClick={() =>
            setEditing({ id: newId(), name: "", description: "", icon: "camera", color: "#FF453A", places: [], settings: {}, output: {}, builtIn: false })
          }
        >
          + {t("eventTypes.new")}
        </TextAction>
        <TextAction
          onClick={async () => {
            setError("");
            try {
              const preset = await window.shooty.importEventType();
              if (!preset) return;
              // Ids are only unique on the device that made them.
              save(all.some((e) => e.id === preset.id) ? { ...preset, id: newId() } : preset);
            } catch {
              setError(t("eventTypes.importFailed"));
            }
          }}
        >
          {t("eventTypes.import")} ›
        </TextAction>
      </div>
      {error && (
        <p className="meta bad" role="alert">
          {error}
        </p>
      )}
      {editing && (
        <EventTypeEditor
          preset={editing}
          defaults={stored.defaults}
          onClose={() => setEditing(null)}
          onSave={(p) => {
            save(p);
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

interface DraftPlace {
  name: string;
  where: string;
}

function EventTypeEditor({ preset, defaults, onClose, onSave }: { preset: EventPreset; defaults: AppSettings["defaults"]; onClose(): void; onSave(p: EventPreset): void }) {
  const { t, intlLocale } = useI18n();
  const [name, setName] = useState(preset.name);
  const [description, setDescription] = useState(preset.description);
  const [places, setPlaces] = useState<DraftPlace[]>(() => preset.places.map((p) => ({ name: p.name, where: p.lat !== undefined && p.lon !== undefined ? `${p.lat}, ${p.lon}` : "" })));
  const [radius, setRadius] = useState(preset.settings.radiusMeters ?? defaults.radiusMeters);
  const [dwell, setDwell] = useState(Math.round((preset.settings.minDwellMs ?? defaults.minDwellMs) / 60_000));
  const [transit, setTransit] = useState(preset.settings.transit ?? defaults.transit);
  const [template, setTemplate] = useState(preset.output.template ?? defaults.folderTemplate);
  const [writeGps, setWriteGps] = useState(preset.output.writeGps ?? defaults.writeGps);
  const fmt = new Intl.NumberFormat(intlLocale);

  const unreadable = places.map((p) => p.where.trim().length > 0 && !parseCoordinates(p.where));
  const templateProblem = isValidTemplate(template) ? null : t("settings.names.unknownToken");
  const named = places.filter((p) => p.name.trim());
  const canSave = name.trim().length > 0 && !templateProblem && !unreadable.some(Boolean);
  const setPlace = (i: number, patch: Partial<DraftPlace>) => setPlaces(places.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const submit = () => {
    if (!canSave) return;
    onSave({
      ...preset,
      name: name.trim(),
      description: description.trim(),
      places: named.map((p) => {
        const at = parseCoordinates(p.where);
        return { name: p.name.trim(), ...(at ? { lat: at.lat, lon: at.lon } : {}) };
      }),
      settings: { ...preset.settings, radiusMeters: radius, minDwellMs: dwell * 60_000, transit },
      output: { ...preset.output, template, writeGps, mode: preset.output.mode ?? "folders" },
      builtIn: false,
    });
  };

  return (
    <Modal open onClose={onClose} labelledBy="event-type-title" className="event-type-editor">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 id="event-type-title" className="display">
          {preset.name ? preset.name : t("eventTypes.new")}
        </h2>
        <label className="field">
          <span className="field-head">{t("eventTypes.name")}</span>
          <input className="text-input" autoComplete="off" spellCheck={false} value={name} data-autofocus placeholder={t("eventTypes.namePlaceholder")} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-head">{t("eventTypes.description")}</span>
          <input className="text-input" autoComplete="off" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>

        <div className="field">
          <span className="field-head">{t("eventTypes.usualPlaces")}</span>
          <p className="meta">{t("eventTypes.usualPlaces.hint")}</p>
          {places.map((p, i) => (
            <div key={i} className="ob-row type-place">
              <input className="text-input" autoComplete="off" spellCheck={false} value={p.name} aria-label={t("desktop.place.name")} placeholder={t("desktop.place.name")} onChange={(e) => setPlace(i, { name: e.target.value })} />
              <input
                className="text-input"
                autoComplete="off"
                spellCheck={false}
                inputMode="url"
                value={p.where}
                aria-label={t("desktop.place.where")}
                aria-invalid={unreadable[i]}
                placeholder={t("eventTypes.whereOptional")}
                onChange={(e) => setPlace(i, { where: e.target.value })}
              />
              <IconButton icon="x" size={13} label={`${t("desktop.operator.remove")}: ${p.name}`} onClick={() => setPlaces(places.filter((_, j) => j !== i))} />
            </div>
          ))}
          {unreadable.some(Boolean) && <small className="meta field-hint bad">{t("desktop.place.notFound")}</small>}
          <div className="actions">
            <TextAction onClick={() => setPlaces([...places, { name: "", where: "" }])}>+ {t("desktop.place.add")}</TextAction>
          </div>
        </div>

        <div className="field">
          <div className="field-head">
            <span>{t("desktop.options.radius")}</span>
            <span className="value num">{fmt.format(radius)} m</span>
          </div>
          <Slider label={t("desktop.options.radius")} min={50} max={1000} step={25} value={radius} minLabel="50 m" maxLabel="1 km" onChange={setRadius} />
        </div>
        <div className="field">
          <div className="field-head">
            <span>{t("desktop.options.dwell")}</span>
            <span className="value num">{fmt.format(dwell)} min</span>
          </div>
          <Slider label={t("desktop.options.dwell")} min={1} max={30} step={1} value={dwell} minLabel="1 min" maxLabel="30 min" onChange={setDwell} />
        </div>
        <div className="srow">
          <span>{t("desktop.options.transit")}</span>
          <Segmented<typeof transit>
            label={t("desktop.options.transit")}
            value={transit}
            onChange={setTransit}
            options={[
              { value: "nearest-in-time", label: t("desktop.options.transit.nearest") },
              { value: "unknown", label: t("desktop.options.transit.unknown") },
            ]}
          />
        </div>
        <TemplateField
          label={t("settings.names.folders")}
          value={template}
          tokens={TEMPLATE_TOKENS}
          problem={templateProblem}
          example={templateProblem ? "" : `${renderPathTemplate(template, { ...SAMPLE, event: name.trim() || SAMPLE.event }).join(" / ")} / ${SAMPLE.original}.CR3`}
          onChange={setTemplate}
        />
        <div className="srow">
          <span>{t("settings.grouping.gps")}</span>
          <Toggle label={t("settings.grouping.gps")} checked={writeGps} onChange={setWriteGps} />
        </div>

        <div className="modal-actions">
          <TextAction onClick={onClose}>{t("desktop.cancel")}</TextAction>
          <Button variant="primary" type="submit" disabled={!canSave}>
            {t("eventTypes.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
