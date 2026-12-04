import type { LoadedReport } from "../../../shared/types";
import { shortPath } from "../format";
import { useI18n } from "../i18n";
import { Button, IconButton, Reveal, TextAction } from "../ui";

export interface OperatorDraft {
  id: string;
  name: string;
  folders: string[];
  reports: LoadedReport[];
}

/** The name to show and use: what the user typed, or "Shooter 2" in the current language. */
export function operatorLabel(op: OperatorDraft, index: number, t: (key: "desktop.operator.default", params: { n: number }) => string) {
  return op.name.trim() || t("desktop.operator.default", { n: index + 1 });
}


export function Setup({
  operators,
  onChange,
  onAnalyze,
}: {
  operators: OperatorDraft[];
  onChange(operators: OperatorDraft[]): void;
  onAnalyze(): void;
}) {
  const { t } = useI18n();
  const update = (id: string, patch: Partial<OperatorDraft>) => onChange(operators.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const canAnalyze = operators.some((o) => o.folders.length > 0);

  const addFolders = async (op: OperatorDraft) => {
    const folders = await window.shooty.pickFolders();
    if (folders.length) update(op.id, { folders: [...new Set([...op.folders, ...folders])] });
  };
  const addReports = async (op: OperatorDraft) => {
    const reports = await window.shooty.pickReports();
    const known = new Set(op.reports.map((r) => r.path));
    if (reports.length) update(op.id, { reports: [...op.reports, ...reports.filter((r) => !known.has(r.path))] });
  };

  return (
    <div className="setup">
      <div className="setup-scroll">
        <header className="setup-head">
          <Reveal as="h1" className="display" text={t("desktop.setup.title")} />
          <p className="lede rise" style={{ ["--d" as string]: "200ms" }}>
            {t("desktop.setup.subtitle")}
          </p>
        </header>

        <ol className="shooters">
          {operators.map((op, index) => (
            <li key={op.id} className="shooter rise" style={{ ["--d" as string]: `${260 + index * 80}ms` }}>
              <div className="shooter-head">
                <span className="label idx num">{String(index + 1).padStart(2, "0")}</span>
                <input
                  className="name-input"
                  name={`shooter-${index + 1}`}
                  autoComplete="off"
                  spellCheck={false}
                  value={op.name}
                  placeholder={`${operatorLabel({ ...op, name: "" }, index, t)}…`}
                  aria-label={t("desktop.operator.name")}
                  onChange={(e) => update(op.id, { name: e.target.value })}
                />
                {operators.length > 1 && (
                  <IconButton icon="x" size={14} label={t("desktop.operator.remove")} onClick={() => onChange(operators.filter((o) => o.id !== op.id))} />
                )}
              </div>

              <div className="shooter-body">
                <div className="sources">
                  <h3 className="label">{t("desktop.operator.folders")}</h3>
                  <ul className="paths">
                    {op.folders.map((f) => (
                      <li key={f} title={f}>
                        <span className="path-text">{shortPath(f)}</span>
                        <IconButton icon="x" size={12} label={t("desktop.operator.remove")} onClick={() => update(op.id, { folders: op.folders.filter((x) => x !== f) })} />
                      </li>
                    ))}
                  </ul>
                  <TextAction onClick={() => void addFolders(op)}>+ {t("desktop.operator.addFolder")}</TextAction>
                </div>

                <div className="sources">
                  <h3 className="label">{t("desktop.operator.reports")}</h3>
                  <ul className="paths">
                    {op.reports.map((r) => (
                      <li key={r.path} title={r.error ?? r.path} className={r.error ? "bad" : ""}>
                        <span className="path-text">{r.fileName}</span>
                        <span className="label num">{r.report ? t("count.places", { count: r.report.places.length }) : t("desktop.report.invalid")}</span>
                        <IconButton icon="x" size={12} label={t("desktop.operator.remove")} onClick={() => update(op.id, { reports: op.reports.filter((x) => x.path !== r.path) })} />
                      </li>
                    ))}
                  </ul>
                  <TextAction onClick={() => void addReports(op)}>+ {t("desktop.operator.addReport")}</TextAction>
                </div>
              </div>

              {op.folders.length > 0 && !op.reports.some((r) => r.report) && (
                <p className="warn-line">
                  <span className="rec" aria-hidden="true" />
                  {t("desktop.operator.noReport")}
                </p>
              )}
            </li>
          ))}
        </ol>

        <TextAction className="add-shooter" onClick={() => onChange([...operators, { id: crypto.randomUUID(), name: "", folders: [], reports: [] }])}>
          + {t("desktop.operator.add")}
        </TextAction>
      </div>

      <footer className="setup-foot">
        <div className="foot-text">
          <p>{t("desktop.privacy")}</p>
          <p className="made-in">{t("app.madeIn").replace(/\s*🇷🇴/u, "")}</p>
        </div>
        <div className="foot-action">
          {!canAnalyze && <span className="hint">{t("desktop.setup.needFolder")}</span>}
          <Button variant="primary" icon={undefined} disabled={!canAnalyze} onClick={onAnalyze}>
            {t("desktop.setup.analyze")}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
        </div>
      </footer>
    </div>
  );
}
