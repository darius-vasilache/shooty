import { FILE_NAME_TOKENS, fileNameTemplateProblem, isValidTemplate, KEEP_FILE_NAMES, PRESET_RADIUS, renderFileName, renderPathTemplate, TEMPLATE_TOKENS } from "@shooty/core";
import { useEffect, useState } from "react";
import type { AppSettings, SessionDefaults } from "../../../shared/types";
import { useI18n } from "../i18n";
import { Segmented, Slider, Toggle } from "../ui";
import { TOKEN_LABEL } from "./Review";

/** What the examples are made of: one shot at a wedding. */
export const SAMPLE = {
  date: "2026-06-14",
  seq: 3,
  place: "Biserica Sf. Nicolae",
  operator: "Ana",
  camera: "Canon EOS R7",
  event: "Nunta Ioana & Andrei",
  nr: 7,
  time: "13-52-10",
  original: "C88A3560",
};

/** A template typed by hand, with buttons that add tokens and a live example under it. */
export function TemplateField({
  label,
  value,
  tokens,
  problem,
  example,
  onChange,
}: {
  label: string;
  value: string;
  tokens: readonly string[];
  problem: string | null;
  example: string;
  onChange(value: string): void;
}) {
  const { t } = useI18n();
  const id = label.replace(/\W+/g, "-").toLowerCase();
  return (
    <div className="field template-field">
      <label className="field-head" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="text-input mono" autoComplete="off" spellCheck={false} value={value} aria-invalid={!!problem} onChange={(e) => onChange(e.target.value)} />
      <div className="token-chips" role="group" aria-label={t("settings.names.tokens")}>
        {tokens.map((token) => (
          <button key={token} type="button" className="chip" onClick={() => onChange(`${value}{${token === "nr" ? "nr:4" : token}}`)}>
            {TOKEN_LABEL[token]?.(t) ?? token}
          </button>
        ))}
      </div>
      <small className={`meta field-hint ${problem ? "bad" : "good"}`} aria-live="polite">
        {problem ?? example}
      </small>
    </div>
  );
}

/**
 * Settings › New sessions: how a session starts (grouping, folder layout, file names), unless
 * the event type says otherwise. Each session can still change them on the review screen.
 */
export function SessionDefaultsSettings({ stored, onChange }: { stored: AppSettings | null; onChange(patch: Partial<AppSettings>): void }) {
  const { t, intlLocale } = useI18n();
  const saved = stored?.defaults;
  const [draft, setDraft] = useState<SessionDefaults | null>(saved ?? null);
  useEffect(() => {
    if (saved) setDraft(saved);
  }, [saved]);
  if (!draft) return null;

  const folderProblem = isValidTemplate(draft.folderTemplate) ? null : t("settings.names.unknownToken");
  const fileProblemCode = draft.fileNameTemplate.trim() ? fileNameTemplateProblem(draft.fileNameTemplate) : "invalid";
  const fileProblem = fileProblemCode === "not-unique" ? t("settings.names.notUnique") : fileProblemCode ? t("settings.names.unknownToken") : null;
  // Saved as soon as it's valid; an invalid template stays a draft.
  const update = (patch: Partial<SessionDefaults>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    const fileOk = fileNameTemplateProblem(next.fileNameTemplate) === null;
    if (isValidTemplate(next.folderTemplate) && fileOk) onChange({ defaults: next });
  };
  const renaming = draft.fileNameTemplate !== KEEP_FILE_NAMES;
  const fmt = new Intl.NumberFormat(intlLocale);

  return (
    <section className="session-defaults">
      <h3 className="label">{t("settings.names")}</h3>
      <TemplateField
        label={t("settings.names.folders")}
        value={draft.folderTemplate}
        tokens={TEMPLATE_TOKENS}
        problem={folderProblem}
        example={folderProblem ? "" : `${renderPathTemplate(draft.folderTemplate, SAMPLE).join(" / ")} / ${SAMPLE.original}.CR3`}
        onChange={(folderTemplate) => update({ folderTemplate })}
      />
      <div className="srow">
        <span>{t("settings.names.rename")}</span>
        <Toggle label={t("settings.names.rename")} checked={renaming} onChange={(on) => update({ fileNameTemplate: on ? "{date}_{place}_{nr:4}" : KEEP_FILE_NAMES })} />
      </div>
      {renaming && (
        <TemplateField
          label={t("settings.names.files")}
          value={draft.fileNameTemplate}
          tokens={FILE_NAME_TOKENS}
          problem={fileProblem}
          example={fileProblem ? "" : `${renderFileName(draft.fileNameTemplate, SAMPLE)}.CR3`}
          onChange={(fileNameTemplate) => update({ fileNameTemplate })}
        />
      )}
      <p className="meta settings-hint">{t("settings.names.hint")}</p>

      <h3 className="label defaults-head">{t("settings.grouping")}</h3>
      <div className="field">
        <div className="field-head">
          <span>{t("desktop.options.radius")}</span>
          <span className="value num">{fmt.format(draft.radiusMeters)} m</span>
        </div>
        <Slider label={t("desktop.options.radius")} min={PRESET_RADIUS.min} max={PRESET_RADIUS.max} step={PRESET_RADIUS.step} value={draft.radiusMeters} minLabel="50 m" maxLabel="1 km" onChange={(radiusMeters) => update({ radiusMeters })} />
      </div>
      <div className="field">
        <div className="field-head">
          <span>{t("desktop.options.dwell")}</span>
          <span className="value num">{fmt.format(Math.round(draft.minDwellMs / 60_000))} min</span>
        </div>
        <Slider
          label={t("desktop.options.dwell")}
          min={1}
          max={30}
          step={1}
          value={Math.round(draft.minDwellMs / 60_000)}
          minLabel="1 min"
          maxLabel="30 min"
          onChange={(m) => update({ minDwellMs: m * 60_000 })}
        />
      </div>
      <div className="srow">
        <span>{t("desktop.options.transit")}</span>
        <Segmented<SessionDefaults["transit"]>
          label={t("desktop.options.transit")}
          value={draft.transit}
          onChange={(transit) => update({ transit })}
          options={[
            { value: "nearest-in-time", label: t("desktop.options.transit.nearest") },
            { value: "unknown", label: t("desktop.options.transit.unknown") },
          ]}
        />
      </div>
      <div className="srow">
        <span>{t("settings.grouping.gps")}</span>
        <Toggle label={t("settings.grouping.gps")} checked={draft.writeGps} onChange={(writeGps) => update({ writeGps })} />
      </div>
    </section>
  );
}
