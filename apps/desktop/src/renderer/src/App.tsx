import { allEventTypes, live, teamMembers, userEventTypes, type EventPreset, type Report } from "@shooty/core";
import { useEffect, useRef, useState } from "react";
import type { ApplyRequest, ApplyResult, Progress, Project, ReviewSnapshot, ScanResult, SessionDefaults, UndoResult, AvatarOptions, AppSettings } from "../../shared/types";
import { Crash } from "./components/Crash";
import { Onboarding } from "./components/Onboarding";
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
  const { t, locale } = useI18n();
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
  // How new sessions start (Settings › Folders and names, grouping): read again when Settings closes.
  const [defaults, setDefaults] = useState<SessionDefaults | undefined>(undefined);
  const [avatar, setAvatar] = useState<AvatarOptions | undefined>(undefined);
  // All settings, for the first-start setup and the profile (places, cameras, team).
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const takeSettings = (s: AppSettings) => {
    setAppSettings(s);
    setDefaults(s.defaults);
    setAvatar(s.avatar);
  };
  useEffect(() => {
    if (!settingsOpen) void window.shooty.getSettings().then(takeSettings);
  }, [settingsOpen]);
  const profile = appSettings?.profile;
  // The event type picked on the first screen (none: the session takes Settings' defaults).
  const [eventType, setEventType] = useState<EventPreset | null>(null);

  useEffect(() => window.shooty.onProgress(setProgress), []);
  useEffect(() => {
    if (operators.length > 0 || !appSettings) return;
    // A new session starts with the team from the profile (or just you, by your name).
    const me = appSettings.profile.name?.trim() ?? "";
    const team = appSettings.profile.work === "team" ? teamMembers(appSettings.profile).map((m) => m.name.trim()).filter((n) => n !== me) : [];
    setOperators([me, ...team].filter((n, i) => i === 0 || n).map((name) => ({ id: crypto.randomUUID(), name, folders: [], reports: [] })));
  }, [operators.length, appSettings]);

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

  // The project this session is saved as (Recent projects), and the review it left off at.
  const [projectId, setProjectId] = useState<string | null>(null);
  const project = useRef<{ id: string; name: string; createdAt: number; files: number; places: number; review?: ReviewSnapshot; eventType?: EventPreset } | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const saveProject = (patch: Partial<Project> = {}, ops: OperatorDraft[] = operators) => {
    const p = project.current;
    if (!p) return;
    const operatorsToKeep = ops.map(({ id, name, folders, reports }) => ({ id, name, folders, reports }));
    void window.shooty
      .saveProject({ id: p.id, name: p.name, createdAt: p.createdAt, updatedAt: Date.now(), files: p.files, places: p.places, operators: operatorsToKeep, ...(p.review ? { review: p.review } : {}), ...(p.eventType ? { eventType: p.eventType } : {}), ...patch })
      .catch(() => undefined);
  };
  const onSnapshot = (review: ReviewSnapshot, places: number) => {
    const p = project.current;
    if (!p) return;
    p.review = review;
    p.places = places;
    if (review.folder?.trim()) p.name = review.folder.trim();
    // Saved a moment after the last change, not on every keystroke.
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => saveProject(), 800);
  };

  const analyze = async (ops: OperatorDraft[] = operators) => {
    const generation = ++scanGeneration.current;
    setError(null);
    setProgress(null);
    setScreen("scanning");
    try {
      const reports: Record<string, Report[]> = {};
      for (const o of ops) reports[o.id] = o.reports.flatMap((r) => (r.report ? [r.report] : []));
      const out = await window.shooty.scan({
        operators: ops
          .map((o, i) => ({ id: o.id, name: operatorLabel(o, i, t, activeShooters(ops).length <= 1), folders: o.folders }))
          .filter((o) => o.folders.length),
        reports,
      });
      if (generation !== scanGeneration.current) return;
      if (!project.current) {
        const first = ops.flatMap((o) => o.folders)[0] ?? "";
        const id = crypto.randomUUID();
        project.current = {
          id,
          name: eventType?.name ?? first.split(/[\\/]/).filter(Boolean).pop() ?? first,
          createdAt: Date.now(),
          files: out.media.length,
          places: 0,
          ...(eventType ? { eventType } : {}),
        };
        setProjectId(id);
      }
      project.current.files = out.media.length;
      saveProject({}, ops);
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
        const applied = await window.shooty.apply(request);
        setResult({ apply: applied, groups });
        // Its files have moved: the project stays in the list, marked as done.
        saveProject({ applied: { at: Date.now(), destination: applied.destination } });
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

  const openProject = async (id: string) => {
    const p = await window.shooty.openProject(id);
    if (!p) return;
    const ops: OperatorDraft[] = p.operators.map((o) => ({ id: o.id, name: o.name, folders: o.folders, reports: o.reports }));
    project.current = { id: p.id, name: p.name, createdAt: p.createdAt, files: p.files, places: p.places, ...(p.review ? { review: p.review } : {}), ...(p.eventType ? { eventType: p.eventType } : {}) };
    setEventType(p.eventType ?? null);
    setProjectId(p.id);
    setOperators(ops);
    await analyze(ops);
  };

  const reset = () => {
    project.current = null;
    setProjectId(null);
    setEventType(null);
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
        {screen === "setup" && appSettings && (!appSettings.onboarded || setupOpen) && (
          <Onboarding
            settings={appSettings}
            onDone={(s) => {
              takeSettings(s);
              setSetupOpen(false);
              setOperators([]);
            }}
          />
        )}
        {screen === "setup" && appSettings?.onboarded && !setupOpen && (
          <Setup
            operators={operators}
            onChange={setOperators}
            onAnalyze={() => void analyze()}
            onOpenProject={(id) => void openProject(id)}
            avatar={avatar}
            eventTypes={allEventTypes(locale, userEventTypes(appSettings.profile))}
            eventType={eventType}
            onEventType={setEventType}
            onSettings={takeSettings}
          />
        )}
        {screen === "scanning" && <Working progress={progress} onCancel={cancelScan} title={t("desktop.scan.title")} avatar={avatar} />}
        {screen === "review" && scan && (
          <Review
            key={projectId ?? "new"}
            operators={operators}
            scan={scan}
            initial={project.current?.review}
            defaults={defaults}
            profile={profile}
            eventType={project.current?.eventType}
            onSnapshot={onSnapshot}
            onBack={() => setScreen("setup")}
            onApply={(r, g) => void apply(r, g)}
          />
        )}
        {screen === "applying" && <Working progress={progress} title={progress?.phase === "undoing" ? t("desktop.undoing") : t("desktop.moving")} avatar={avatar} />}
        {screen === "done" && result && (
          <Done result={result.apply} groups={result.groups} undo={undo} onUndo={() => void undoAll()} onNew={reset} avatar={avatar} />
        )}
      </div>
      </Crash>
      <Settings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onRunSetup={() => {
          setSettingsOpen(false);
          setScreen("setup");
          setSetupOpen(true);
        }}
      />
    </div>
  );
}
