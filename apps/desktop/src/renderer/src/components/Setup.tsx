import type { LoadedReport } from "../../../shared/types";
import { useI18n } from "../i18n";
import { Button, Icon } from "../ui";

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

const shortPath = (path: string) => {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts.length > 3 ? `…/${parts.slice(-3).join("/")}` : path;
};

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
  const update = (id: string, patch: Partial<OperatorDraft>) =>
    onChange(operators.map((o) => (o.id === id ? { ...o, ...patch } : o)));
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
      <div className="setup-head">
        <h1>{t("desktop.setup.title")}</h1>
        <p className="lede">{t("desktop.setup.subtitle")}</p>
      </div>

      <div className="operators">
        {operators.map((op, index) => (
          <section key={op.id} className="card operator" style={{ animationDelay: `${index * 40}ms` }}>
            <div className="operator-head">
              <span className="avatar">{operatorLabel(op, index, t)[0]!.toUpperCase()}</span>
              <input
                className="name-input"
                value={op.name}
                placeholder={operatorLabel({ ...op, name: "" }, index, t)}
                aria-label={t("desktop.operator.name")}
                onChange={(e) => update(op.id, { name: e.target.value })}
              />
              {operators.length > 1 && (
                <button
                  className="icon-btn"
                  title={t("desktop.operator.remove")}
                  onClick={() => onChange(operators.filter((o) => o.id !== op.id))}
                >
                  <Icon name="x" />
                </button>
              )}
            </div>

            <div className="field-label">{t("desktop.operator.folders")}</div>
            <ul className="chips">
              {op.folders.map((f) => (
                <li key={f} className="chip" title={f}>
                  <Icon name="folder" size={14} />
                  <span>{shortPath(f)}</span>
                  <button aria-label={t("desktop.operator.remove")} onClick={() => update(op.id, { folders: op.folders.filter((x) => x !== f) })}>
                    <Icon name="x" size={12} />
                  </button>
                </li>
              ))}
              <li>
                <Button variant="ghost" icon="plus" onClick={() => void addFolders(op)}>
                  {t("desktop.operator.addFolder")}
                </Button>
              </li>
            </ul>

            <div className="field-label">{t("desktop.operator.reports")}</div>
            <ul className="chips">
              {op.reports.map((r) => (
                <li key={r.path} className={`chip ${r.error ? "chip-error" : ""}`} title={r.error ?? r.path}>
                  <Icon name={r.error ? "alert" : "file"} size={14} />
                  <span>{r.fileName}</span>
                  {r.report && <em>{t("count.places", { count: r.report.places.length })}</em>}
                  {r.error && <em>{t("desktop.report.invalid")}</em>}
                  <button aria-label={t("desktop.operator.remove")} onClick={() => update(op.id, { reports: op.reports.filter((x) => x.path !== r.path) })}>
                    <Icon name="x" size={12} />
                  </button>
                </li>
              ))}
              <li>
                <Button variant="ghost" icon="plus" onClick={() => void addReports(op)}>
                  {t("desktop.operator.addReport")}
                </Button>
              </li>
            </ul>
            {op.folders.length > 0 && !op.reports.some((r) => r.report) && (
              <p className="hint warn">
                <Icon name="alert" size={13} /> {t("desktop.operator.noReport")}
              </p>
            )}
          </section>
        ))}

        <button
          className="card add-operator"
          onClick={() =>
            onChange([
              ...operators,
              { id: crypto.randomUUID(), name: "", folders: [], reports: [] },
            ])
          }
        >
          <Icon name="plus" size={20} />
          {t("desktop.operator.add")}
        </button>
      </div>

      <footer className="setup-foot">
        <p className="privacy">
          <Icon name="shield" size={14} />
          {t("desktop.privacy")}
        </p>
        <div className="setup-actions">
          {!canAnalyze && <span className="hint">{t("desktop.setup.needFolder")}</span>}
          <Button variant="primary" disabled={!canAnalyze} onClick={onAnalyze}>
            {t("desktop.setup.analyze")}
            <Icon name="arrow" />
          </Button>
        </div>
      </footer>
      <p className="made-in">{t("app.madeIn")}</p>
    </div>
  );
}
