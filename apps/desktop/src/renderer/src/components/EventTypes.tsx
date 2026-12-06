import {
  allEventTypes,
  dropEventType,
  hasOwnVersion,
  isValidTemplate,
  parseCoordinates,
  parsePresetText,
  PRESET_DWELL_MINUTES,
  PRESET_RADIUS,
  renderPathTemplate,
  saveEventType,
  TEMPLATE_TOKENS,
  userEventTypes,
  type EventPreset,
  type ShootyProfile,
} from "@shooty/core";
import { useState } from "react";
import type { AppSettings } from "../../../shared/types";
import { useI18n } from "../i18n";
import { Button, IconButton, Modal, Segmented, Slider, TextAction, Toggle } from "../ui";
import { SAMPLE, TemplateField } from "./SessionDefaults";

const newId = () => `custom-${crypto.randomUUID().slice(0, 8)}`;

/**
 * Settings › Sessions › Event types: Shooty's own and the user's, each with its usual places,
 * grouping and folder layout. As on the phone, Shooty's own can be edited (the change keeps its id
 * and replaces it) and put back. They live in the profile, so Sync carries them to the phone.
 * Picked on the first screen; shared as `.shooty-preset` files or the phone's Share text.
 */
export function EventTypes({ stored, onChange }: { stored: AppSettings | null; onChange(profile: ShootyProfile): void }) {
  const { t, locale } = useI18n();
  const [editing, setEditing] = useState<EventPreset | null>(null);
  const [pasting, setPasting] = useState(false);
  const [error, setError] = useState("");
  if (!stored) return null;
  const profile = stored.profile;
  const all = allEventTypes(locale, userEventTypes(profile));
  const save = (preset: EventPreset) => onChange({ ...profile, eventTypes: saveEventType(profile.eventTypes, preset) });
  // Deletes the user's own type, or puts one of Shooty's back as it shipped.
  const drop = (id: string) => onChange({ ...profile, eventTypes: dropEventType(profile.eventTypes, id) });
  // Ids are only unique on the device that made them: one already here gets a new one.
  // Same id = the same event type, as Sync sees it: pasting or importing it again updates it
  // (the phone shared a newer version) instead of piling up copies with the same name.
  const add = (preset: EventPreset) => save(preset);
  const copy = (preset: EventPreset): EventPreset => ({ ...preset, id: newId(), name: t("eventTypes.copyOf", { name: preset.name }), builtIn: false });
  const changed = (e: EventPreset) => e.builtIn && hasOwnVersion(profile, e.id);
  const meta = (e: EventPreset) =>
    [e.builtIn ? t("eventTypes.builtIn") : "", changed(e) ? t("eventTypes.changed") : "", e.places.length ? t("eventTypes.places", { count: e.places.length }) : "", e.output.template ?? ""]
      .filter(Boolean)
      .join(" · ");

  return (
    <section className="event-types">
      <h3 className="label">{t("eventTypes")}</h3>
      <p className="meta settings-hint">{t("eventTypes.hint")}</p>
      <ul className="event-type-list">
        {all.map((e) => (
          <li key={e.id}>
            <div className="event-type-text">
              <span>{e.name}</span>
              <span className="meta num">{meta(e)}</span>
            </div>
            <div className="row-actions">
              <TextAction onClick={() => setEditing(e)}>{t("eventTypes.edit")}</TextAction>
              <TextAction onClick={() => setEditing(copy(e))}>{t("eventTypes.duplicate")}</TextAction>
              <TextAction onClick={() => void window.shooty.exportEventType(e)}>{t("eventTypes.export")}</TextAction>
              {changed(e) && <TextAction onClick={() => drop(e.id)}>{t("eventTypes.putBack")}</TextAction>}
              {!e.builtIn && <TextAction onClick={() => drop(e.id)}>{t("eventTypes.delete")}</TextAction>}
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
              if (preset) add(preset);
            } catch {
              setError(t("eventTypes.importFailed"));
            }
          }}
        >
          {t("eventTypes.import")} ›
        </TextAction>
        <TextAction onClick={() => setPasting(true)}>{t("eventTypes.paste")} ›</TextAction>
      </div>
      {error && (
        <p className="meta bad" role="alert">
          {error}
        </p>
      )}
      {pasting && (
        <PastePreset
          onClose={() => setPasting(false)}
          onAdd={(p) => {
            add(p);
            setPasting(false);
          }}
        />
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

/** The phone's Share text (or a .shooty-preset file's text) pasted in, read by core. */
function PastePreset({ onClose, onAdd }: { onClose(): void; onAdd(p: EventPreset): void }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);
  const submit = () => {
    try {
      onAdd(parsePresetText(text));
    } catch {
      setFailed(true);
    }
  };
  return (
    <Modal open onClose={onClose} labelledBy="paste-preset-title" className="paste-preset">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 id="paste-preset-title" className="display">
          {t("eventTypes.paste")}
        </h2>
        <p className="meta">{t("eventTypes.pasteHint")}</p>
        <label className="field">
          <span className="field-head">{t("eventTypes.pasteLabel")}</span>
          <textarea
            className="text-input mono preset-paste"
            rows={6}
            autoComplete="off"
            spellCheck={false}
            data-autofocus
            value={text}
            aria-invalid={failed}
            onChange={(e) => {
              setText(e.target.value);
              setFailed(false);
            }}
          />
        </label>
        {failed && (
          <p className="meta bad" role="alert">
            {t("eventTypes.pasteFailed")}
          </p>
        )}
        <div className="modal-actions">
          <TextAction onClick={onClose}>{t("desktop.cancel")}</TextAction>
          <Button variant="primary" type="submit" disabled={!text.trim()}>
            {t("eventTypes.pasteAdd")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface DraftPlace {
  name: string;
  where: string;
  /** Not edited here, but kept: a radius set elsewhere (a shared file) must survive a save. */
  radiusMeters?: number;
}

function EventTypeEditor({ preset, defaults, onClose, onSave }: { preset: EventPreset; defaults: AppSettings["defaults"]; onClose(): void; onSave(p: EventPreset): void }) {
  const { t, intlLocale } = useI18n();
  const [name, setName] = useState(preset.name);
  const [description, setDescription] = useState(preset.description);
  const [places, setPlaces] = useState<DraftPlace[]>(() =>
    preset.places.map((p) => ({ name: p.name, where: p.lat !== undefined && p.lon !== undefined ? `${p.lat}, ${p.lon}` : "", radiusMeters: p.radiusMeters })),
  );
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
        return { name: p.name.trim(), ...(at ? { lat: at.lat, lon: at.lon } : {}), ...(p.radiusMeters !== undefined ? { radiusMeters: p.radiusMeters } : {}) };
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
          <input className="text-input" autoComplete="off" spellCheck={false} value={name} maxLength={200} data-autofocus placeholder={t("eventTypes.namePlaceholder")} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-head">{t("eventTypes.description")}</span>
          <input className="text-input" autoComplete="off" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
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
          <Slider
            label={t("desktop.options.radius")}
            min={PRESET_RADIUS.min}
            max={PRESET_RADIUS.max}
            step={PRESET_RADIUS.step}
            value={radius}
            minLabel={`${fmt.format(PRESET_RADIUS.min)} m`}
            maxLabel="1 km"
            onChange={setRadius}
          />
        </div>
        <div className="field">
          <div className="field-head">
            <span>{t("desktop.options.dwell")}</span>
            <span className="value num">{fmt.format(dwell)} min</span>
          </div>
          <Slider
            label={t("desktop.options.dwell")}
            min={PRESET_DWELL_MINUTES.min}
            max={PRESET_DWELL_MINUTES.max}
            step={PRESET_DWELL_MINUTES.step}
            value={dwell}
            minLabel={`${PRESET_DWELL_MINUTES.min} min`}
            maxLabel={`${PRESET_DWELL_MINUTES.max} min`}
            onChange={setDwell}
          />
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
