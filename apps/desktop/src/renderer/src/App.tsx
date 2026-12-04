import type { Report } from "@shooty/core";
import { useEffect, useRef, useState } from "react";
import type { ApplyRequest, ApplyResult, Progress, ScanResult, UndoResult } from "../../shared/types";
import { Crash } from "./components/Crash";
import { Done } from "./components/Done";
import { Review } from "./components/Review";
import { Settings } from "./components/Settings";
import { activeShooters, operatorLabel, Setup, type OperatorDraft } from "./components/Setup";
import { TitleBar } from "./components/TitleBar";
import { Working } from "./components/Working";
import { useI18n } from "./i18n";
import { IconButton, TextAction } from "./ui";
import { updateLine } from "./components/SystemSettings";
import type { UpdateState } from "../../shared/types";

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
  // A new version, announced once per version (it stays in Settings › Updates).
  const [updateState, setUpdateState] = useState<UpdateState | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState("");
  useEffect(() => window.shooty.onUpdateState(setUpdateState), []);
  const update = updateState && updateState.latest !== updateDismissed ? updateState : null;
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  const scanGeneration = useRef(0);
  const cancelScan = () => {
    scanGeneration.current++;
    window.shooty.cancelScan();
    setScreen("setup");
  };

  const analyze = async () => {
    const generation = ++scanGeneration.current;
    setError(null);
    setProgress(null);
    setScreen("scanning");
    try {
      const reports: Record<string, Report[]> = {};
      for (const o of operators) reports[o.id] = o.reports.flatMap((r) => (r.report ? [r.report] : []));
      const out = await window.shooty.scan({
        operators: operators
          .map((o, i) => ({ id: o.id, name: operatorLabel(o, i, t, activeShooters(operators).length <= 1), folders: o.folders }))
          .filter((o) => o.folders.length),
        reports,
      });
      if (generation !== scanGeneration.current) return;
      setScan(out);
      setScreen("review");
    } catch (error) {
      if (generation !== scanGeneration.current) return;
      setError(message(error));
      setScreen("setup");
    }
  };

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
      <TitleBar step={step} onSettings={() => setSettingsOpen(true)} />
      <div className="toast-region" aria-live="polite">
        {update && (update.status === "ready" || update.status === "available") && (
          <div className="toast update" role="status">
            <span className="rec" aria-hidden="true" />
            <span>{updateLine(update, t)}</span>
            <TextAction onClick={() => void window.shooty.installUpdate()}>
              {update.status === "ready" ? t("settings.updates.install") : t("settings.updates.download")} ›
            </TextAction>
            <IconButton icon="x" size={13} label={t("desktop.error.dismiss")} onClick={() => setUpdateDismissed(update.latest ?? "")} />
          </div>
        )}
        {error && (
          <div className="toast" role="alert">
            <span className="rec" aria-hidden="true" />
            <span>{t("desktop.error", { message: error })}</span>
            <IconButton icon="x" size={13} label={t("desktop.error.dismiss")} onClick={() => setError(null)} />
          </div>
        )}
      </div>
      <Crash
        key={screen}
        labels={{ title: t("desktop.crash.title"), retry: t("desktop.crash.retry"), restart: t("desktop.crash.restart") }}
        onRestart={() => setScreen("setup")}
      >
      <div className="screen">
        {screen === "setup" && <Setup operators={operators} onChange={setOperators} onAnalyze={() => void analyze()} />}
        {screen === "scanning" && <Working progress={progress} onCancel={cancelScan} title={t("desktop.scan.title")} />}
        {screen === "review" && scan && (
          <Review operators={operators} scan={scan} onBack={() => setScreen("setup")} onApply={(r, g) => void apply(r, g)} />
        )}
        {screen === "applying" && <Working progress={progress} title={progress?.phase === "undoing" ? t("desktop.undoing") : t("desktop.moving")} />}
        {screen === "done" && result && (
          <Done result={result.apply} groups={result.groups} undo={undo} onUndo={() => void undoAll()} onNew={reset} />
        )}
      </div>
      </Crash>
      <Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
