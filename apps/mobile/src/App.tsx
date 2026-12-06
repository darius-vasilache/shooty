import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Michroma_400Regular } from "@expo-google-fonts/michroma/400Regular";
import { Tiny5_400Regular } from "@expo-google-fonts/tiny5/400Regular";
import { ArchivoNarrow_400Regular } from "@expo-google-fonts/archivo-narrow/400Regular";
import { ArchivoNarrow_600SemiBold } from "@expo-google-fonts/archivo-narrow/600SemiBold";
import { ArchivoNarrow_700Bold } from "@expo-google-fonts/archivo-narrow/700Bold";
import { BarlowSemiCondensed_400Regular } from "@expo-google-fonts/barlow-semi-condensed/400Regular";
import { BarlowSemiCondensed_600SemiBold } from "@expo-google-fonts/barlow-semi-condensed/600SemiBold";
import { IBMPlexSansCondensed_400Regular } from "@expo-google-fonts/ibm-plex-sans-condensed/400Regular";
import { IBMPlexSansCondensed_600SemiBold } from "@expo-google-fonts/ibm-plex-sans-condensed/600SemiBold";
import { InterTight_400Regular } from "@expo-google-fonts/inter-tight/400Regular";
import { InterTight_600SemiBold } from "@expo-google-fonts/inter-tight/600SemiBold";
import { RobotoCondensed_400Regular } from "@expo-google-fonts/roboto-condensed/400Regular";
import { RobotoCondensed_600SemiBold } from "@expo-google-fonts/roboto-condensed/600SemiBold";
import { RobotoCondensed_700Bold } from "@expo-google-fonts/roboto-condensed/700Bold";
import { parseReport, startSession, type EventPreset, type ReportInput, type ShootyProfile } from "@shooty/core";
import { useFonts } from "expo-font";
import * as Haptics from "expo-haptics";
import * as Sharing from "expo-sharing";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ThemeProvider } from "./brand/Theme";
import { themeFor } from "./brand/themes";
import { I18nProvider } from "./i18n";
import { MotionProvider } from "./motion";
import { Crash } from "./Crash";
import { fileUri, removeText } from "./files";
import { allEventTypes, createTranslator, dropEventType, formatLocalDate, hasOwnVersion, isBuiltInId, resolveLocale, saveEventType, userEventTypes } from "@shooty/core";
import { PresetEditor } from "./screens/PresetEditor";
import { getLocales } from "expo-localization";
import { endLive, onLiveButton, updateLive } from "./live";
import { clearTrack, here, readTrack, startTracking, stopTracking, type LocationAccess } from "./location";
import { Clock } from "./screens/Clock";
import { Home } from "./screens/Home";
import { Report } from "./screens/Report";
import { Session } from "./screens/Session";
import { Setup } from "./screens/Setup";
import { Sync } from "./screens/Sync";
import { loadState, saveState, writeReport, type PhoneState } from "./store";

const VERSION = "0.1.0";
type Screen = "setup" | "home" | "session" | "clock" | "report" | "sync" | "preset";

/** 12 letters and digits: a session id the computer recognises in the clock QR. */
const newSessionId = () => Array.from({ length: 12 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[Math.floor(Math.random() * 56)]).join("");
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

export default function App() {
  const [fontsLoaded] = useFonts({
    Michroma_400Regular,
    Tiny5_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    BarlowSemiCondensed_400Regular,
    BarlowSemiCondensed_600SemiBold,
    InterTight_400Regular,
    InterTight_600SemiBold,
    ArchivoNarrow_400Regular,
    ArchivoNarrow_600SemiBold,
    ArchivoNarrow_700Bold,
    IBMPlexSansCondensed_400Regular,
    IBMPlexSansCondensed_600SemiBold,
    RobotoCondensed_400Regular,
    RobotoCondensed_600SemiBold,
    RobotoCondensed_700Bold,
  });
  const [state, setState] = useState<PhoneState>(loadState);
  const [screen, setScreen] = useState<Screen>(() => (state.session ? "session" : state.profile.setupDone ? "home" : "setup"));
  const [syncBack, setSyncBack] = useState<Screen>("home");
  const [access, setAccess] = useState<LocationAccess | null>(null);
  const [points, setPoints] = useState(() => readTrack().length);
  // Strings for things outside the screens (the Live Activity, the error screen).
  const tRef = useRef(createTranslator(resolveLocale(state.profile.locale ?? "system", getLocales().map((l) => l.languageTag))).t);
  tRef.current = createTranslator(resolveLocale(state.profile.locale ?? "system", getLocales().map((l) => l.languageTag))).t;
  // The event type open for reading and changing.
  const [editing, setEditing] = useState<{ preset: EventPreset; isNew: boolean } | null>(null);
  const locale = resolveLocale(state.profile.locale ?? "system", getLocales().map((l) => l.languageTag));
  const presets = allEventTypes(locale, userEventTypes(state.profile));
  // Event types live in the profile, so Sync carries them (and their removals) to the computer.
  const savePreset = (p: EventPreset) => update((s) => ({ ...s, profile: { ...s.profile, eventTypes: saveEventType(s.profile.eventTypes, p) } }));
  const dropPreset = (id: string) => update((s) => ({ ...s, profile: { ...s.profile, eventTypes: dropEventType(s.profile.eventTypes, id) } }));
  const [last, setLast] = useState<PhoneState["reports"][number] | null>(null);

  // Always from the latest state (a location can take seconds to arrive), saved on every change.
  const latest = useRef(state);
  const update = (change: (s: PhoneState) => PhoneState) => {
    const next = change(latest.current);
    latest.current = next;
    setState(next);
    try {
      saveState(next);
    } catch {
      // Kept in memory; the next change tries again.
    }
  };
  const setProfile = (profile: ShootyProfile) => update((s) => ({ ...s, profile }));
  const setSession = (change: (session: ReportInput) => ReportInput) => update((s) => (s.session ? { ...s, session: change(s.session) } : s));

  // While recording: count the places noted (the background task writes them).
  useEffect(() => {
    if (screen !== "session") return;
    const id = setInterval(() => setPoints(readTrack().length), 5000);
    return () => clearInterval(id);
  }, [screen]);
  // Back after a restart in the middle of a session: keep noting.
  useEffect(() => {
    if (state.session && !state.paused) void startTracking(tRef.current("phone.tracking.notice")).then(setAccess);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The Live Activity follows the session; its buttons act like the ones on screen.
  const live = (s: ReportInput | null) => {
    if (!s) return endLive();
    updateLive({
      event: s.event?.name ?? "Shooty",
      since: s.createdAt,
      places: (s.places ?? []).filter((p) => p.origin === "manual").length,
      markers: (s.logs ?? []).filter((l) => l.type === "marker").length,
      placeLabel: tRef.current("phone.session.here"),
      markerLabel: tRef.current("phone.session.marker"),
    });
  };
  useEffect(() => live(state.session), [state.session]);
  const placeCount = useRef(0);
  useEffect(
    () =>
      onLiveButton((target) => {
        if (!latest.current.session) return;
        if (target === "marker") marker();
        if (target === "place") void markPlace(`${tRef.current("phone.session.placeN")} ${++placeCount.current}`);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const start = async (preset: EventPreset) => {
    clearTrack();
    const session = startSession(preset, {
      sessionId: newSessionId(),
      now: Date.now(),
      utcOffsetMinutes: -new Date().getTimezoneOffset(),
      appVersion: VERSION,
      platform: Platform.OS === "android" ? "android" : "ios",
      ...(state.profile.name?.trim() ? { operatorName: state.profile.name.trim() } : {}),
    });
    update((s) => ({ ...s, session }));
    setPoints(0);
    setScreen("session");
    setAccess(await startTracking(tRef.current("phone.tracking.notice")));
    setPoints(readTrack().length);
  };

  // The moment counts, not when the position arrives: the place is noted at once, its position added when known.
  const markPlace = async (name: string) => {
    const id = newId("place");
    const t = Date.now();
    setSession((s) => ({
      ...s,
      places: [...(s.places ?? []), { id, name, origin: "manual" }],
      locationEvents: [...(s.locationEvents ?? []), { type: "set", t, placeId: id }],
    }));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const at = await here();
    if (at) setSession((s) => ({ ...s, places: (s.places ?? []).map((p) => (p.id === id ? { ...p, lat: at.lat, lon: at.lon } : p)) }));
  };

  const marker = () => {
    setSession((s) => ({ ...s, logs: [...(s.logs ?? []), { id: newId("log"), t: Date.now(), type: "marker" }] }));
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  };

  const openClock = () => {
    setSession((s) => ({ ...s, syncs: [...(s.syncs ?? []), { method: "qr", id: newId("sync"), t: Date.now() }] }));
    setScreen("clock");
  };

  const stop = async () => {
    await stopTracking();
    endLive();
    const s = latest.current.session;
    if (!s) return;
    const track = readTrack();
    // Checked against the same schema the computer reads; the profile rides along for sync.
    const report = parseReport({ ...s, track });
    const json = JSON.stringify({ ...report, profile: state.profile }, null, 1);
    // The day where the shoot was, as the computer writes it in folder names (YYYY-MM-DD).
    const name = `${s.event?.name ?? "Shooty"} ${formatLocalDate(s.createdAt, s.utcOffsetMinutes)}`;
    const file = writeReport(`${name} ${s.sessionId.slice(0, 4)}`, json);
    const entry = { file, name, at: s.createdAt, places: report.places.filter((p) => p.origin === "manual").length, points: track.length };
    update((st) => ({ ...st, session: null, paused: false, reports: [...st.reports, entry].slice(-20) }));
    clearTrack();
    setLast(entry);
    setScreen("report");
  };

  const share = async (fileName: string) => {
    const uri = fileUri(fileName);
    if (uri && (await Sharing.isAvailableAsync())) await Sharing.shareAsync(uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: fileName });
  };

  const theme = themeFor(state.profile);
  if (!fontsLoaded) return <View style={[styles.root, { backgroundColor: "#000" }]} />;

  const body = () => {
    switch (screen) {
      case "setup":
        return (
          <Setup
            profile={state.profile}
            onChange={setProfile}
            onSync={() => {
              setSyncBack("setup");
              setScreen("sync");
            }}
            onDone={() => {
              setProfile({ ...state.profile, setupDone: true, updatedAt: { ...state.profile.updatedAt, setupDone: Date.now() } });
              setScreen("home");
            }}
          />
        );
      case "home":
        return (
          <Home
            profile={state.profile}
            reports={state.reports}
            onChange={setProfile}
            onStart={(p) => void start(p)}
            onShare={(f) => void share(f)}
            onSync={() => {
              setSyncBack("home");
              setScreen("sync");
            }}
            onSetup={() => setScreen("setup")}
            motion={state.motion ?? "full"}
            onMotion={(motion) => update((s) => ({ ...s, motion }))}
            presets={presets}
            recording={!!state.session}
            onRenameReport={(file, name) => update((s) => ({ ...s, reports: s.reports.map((r) => (r.file === file ? { ...r, name } : r)) }))}
            onDeleteReport={(file) => {
              removeText(file);
              update((s) => ({ ...s, reports: s.reports.filter((r) => r.file !== file) }));
            }}
            onBackToSession={() => setScreen("session")}
            onEditPreset={(p) => {
              setEditing(
                p
                  ? { preset: p, isNew: false }
                  : { preset: { id: newId("custom").toLowerCase().replace(/[^a-z0-9-]/g, ""), name: "", description: "", icon: "camera", color: "#FF453A", places: [], settings: {}, output: {}, builtIn: false }, isNew: true },
              );
              setScreen("preset");
            }}
          />
        );
      case "session":
        return (
          <Session
            session={state.session!}
            profile={state.profile}
            points={points}
            access={access}
            onHere={(n) => void markPlace(n)}
            onMarker={marker}
            onClock={openClock}
            onStop={() => void stop()}
            paused={!!state.paused}
            onPause={() => {
              void stopTracking();
              update((s) => ({ ...s, paused: true }));
            }}
            onResume={() => {
              update((s) => ({ ...s, paused: false }));
              void startTracking(tRef.current("phone.tracking.notice")).then(setAccess);
            }}
            onMenu={() => setScreen("home")}
          />
        );
      case "preset":
        return editing ? (
          <PresetEditor
            key={editing.preset.id}
            preset={editing.preset}
            isNew={editing.isNew}
            changed={isBuiltInId(editing.preset.id) && hasOwnVersion(state.profile, editing.preset.id)}
            onSave={(p) => {
              savePreset(p);
              setScreen("home");
            }}
            onStart={(p) => {
              savePreset(p);
              void start(p);
            }}
            onDelete={() => {
              dropPreset(editing.preset.id);
              setScreen("home");
            }}
            onReset={() => {
              dropPreset(editing.preset.id);
              setScreen("home");
            }}
            onClose={() => setScreen("home")}
          />
        ) : null;
      case "clock":
        return <Clock sessionId={state.session!.sessionId} onDone={() => setScreen("session")} />;
      case "report":
        return <Report name={last?.name ?? ""} places={last?.places ?? 0} points={last?.points ?? 0} onSend={() => last && void share(last.file)} onHome={() => setScreen("home")} />;
      case "sync":
        return (
          <Sync
            profile={state.profile}
            onMerged={(p) => setProfile(p)}
            onClose={() => setScreen(state.profile.setupDone || syncBack === "home" ? "home" : "setup")}
          />
        );
    }
  };

  return (
    <SafeAreaProvider>
      <I18nProvider preference={state.profile.locale ?? "system"}>
        <MotionProvider preference={state.motion ?? "full"}>
        {/* The main camera's look for everything; the same app underneath. */}
        <ThemeProvider theme={theme}>
          <SafeAreaView style={[styles.root, { backgroundColor: theme.color.bg }]}>
            <StatusBar style="light" />
            {/* Fields stay above the keyboard. */}
            <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
              <Crash key={screen} title={tRef.current("phone.crash.title")} back={tRef.current("phone.crash.back")} onBack={() => setScreen(latest.current.session ? "session" : "home")}>
                <View style={styles.root}>{body()}</View>
              </Crash>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </ThemeProvider>
        </MotionProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
