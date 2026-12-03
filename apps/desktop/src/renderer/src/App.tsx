import type { Report } from "@shooty/core";
import { useEffect, useState } from "react";
import type { ApplyRequest, ApplyResult, Progress, ScanResult, UndoResult } from "../../shared/types";
import { Done } from "./components/Done";
import { Review } from "./components/Review";
import { operatorLabel, Setup, type OperatorDraft } from "./components/Setup";
import { TitleBar } from "./components/TitleBar";
import { Working } from "./components/Working";
import { useI18n } from "./i18n";
import { Icon } from "./ui";

type Screen = "setup" | "scanning" | "review" | "applying" | "done";

const message = (error: unknown) => (error instanceof Error ? error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(error));

export function App() {
  const { t } = useI18n();
  const [screen, setScreen] = useState<Screen>("setup");
  const [operators, setOperators] = useState<OperatorDraft[]>([]);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [result, setResult] = useState<{ apply: ApplyResult; groups: number } | null>(null);
  const [undo, setUndo] = useState<UndoResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => window.shooty.onProgress(setProgress), []);
  useEffect(() => {
    if (operators.length === 0) setOperators([{ id: crypto.randomUUID(), name: "", folders: [], reports: [] }]);
  }, [operators.length]);

  const run = async (next: Screen, task: () => Promise<void>, fallback: Screen) => {
    setError(null);
    setProgress(null);
    setScreen(next);
    try {
      await task();
    } catch (e) {
      setError(message(e));
      setScreen(fallback);
    }
  };

  const analyze = () =>
    run(
      "scanning",
      async () => {
        const reports: Record<string, Report[]> = {};
        for (const o of operators) reports[o.id] = o.reports.flatMap((r) => (r.report ? [r.report] : []));
        const out = await window.shooty.scan({
          operators: operators
            .map((o, i) => ({ id: o.id, name: operatorLabel(o, i, t), folders: o.folders }))
            .filter((o) => o.folders.length),
          reports,
        });
        setScan(out);
        setScreen("review");
      },
      "setup",
    );

  const apply = (request: ApplyRequest, groups: number) =>
    run(
      "applying",
      async () => {
        setResult({ apply: await window.shooty.apply(request), groups });
        setUndo(null);
        setScreen("done");
      },
      "review",
    );

  const undoAll = () =>
    run(
      "applying",
      async () => {
        setUndo(await window.shooty.undo(result!.apply.journalPath));
        setScreen("done");
      },
      "done",
    );

  const reset = () => {
    setOperators([]);
    setScan(null);
    setResult(null);
    setUndo(null);
    setScreen("setup");
  };

  const step = screen === "setup" || screen === "scanning" ? "setup" : screen === "done" ? "done" : "review";

  return (
    <div className="app">
      <TitleBar step={step} />
      {error && (
        <div className="toast" role="alert">
          <Icon name="alert" size={15} />
          {t("desktop.error", { message: error })}
          <button onClick={() => setError(null)} aria-label="×">
            <Icon name="x" size={13} />
          </button>
        </div>
      )}
      <div className="screen" key={screen}>
        {screen === "setup" && <Setup operators={operators} onChange={setOperators} onAnalyze={() => void analyze()} />}
        {screen === "scanning" && <Working progress={progress} title={t("desktop.scan.title")} />}
        {screen === "review" && scan && (
          <Review operators={operators} scan={scan} onBack={() => setScreen("setup")} onApply={(r, g) => void apply(r, g)} />
        )}
        {screen === "applying" && <Working progress={progress} title={progress?.phase === "undoing" ? t("desktop.undoing") : t("desktop.moving")} />}
        {screen === "done" && result && (
          <Done result={result.apply} groups={result.groups} undo={undo} onUndo={() => void undoAll()} onNew={reset} />
        )}
      </div>
    </div>
  );
}
