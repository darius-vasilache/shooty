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
import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ThemeProvider } from "./brand/Theme";
import { themeFor } from "./brand/themes";
import { I18nProvider } from "./i18n";
import { fileUri } from "./files";
import { clearTrack, here, readTrack, startTracking, stopTracking, type LocationAccess } from "./location";
import { Clock } from "./screens/Clock";
import { Home } from "./screens/Home";
import { Report } from "./screens/Report";
import { Session } from "./screens/Session";
import { Setup } from "./screens/Setup";
import { Sync } from "./screens/Sync";
import { loadState, saveState, writeReport, type PhoneState } from "./store";

const VERSION = "0.1.0";
type Screen = "setup" | "home" | "session" | "clock" | "report" | "sync";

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
  const [last, setLast] = useState<PhoneState["reports"][number] | null>(null);

  const update = (next: PhoneState) => {
    setState(next);
    saveState(next);
  };
  const setProfile = (profile: ShootyProfile) => update({ ...state, profile });
  const setSession = (session: ReportInput | null) => update({ ...state, session });

  // While recording: count the places noted (the background task writes them).
  useEffect(() => {
    if (screen !== "session") return;
    const id = setInterval(() => setPoints(readTrack().length), 5000);
    return () => clearInterval(id);
  }, [screen]);
  // Back after a restart in the middle of a session: keep noting.
  useEffect(() => {
    if (state.session) void startTracking().then(setAccess);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setSession(session);
    setPoints(0);
    setScreen("session");
    setAccess(await startTracking());
    setPoints(readTrack().length);
  };

  const markPlace = async (name: string) => {
    const s = state.session!;
    const at = await here();
    const id = newId("place");
    const t = Date.now();
    setSession({
      ...s,
      places: [...(s.places ?? []), { id, name, origin: "manual", ...(at ? { lat: at.lat, lon: at.lon } : {}) }],
      locationEvents: [...(s.locationEvents ?? []), { type: "set", t, placeId: id }],
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };

  const marker = () => {
    const s = state.session!;
    setSession({ ...s, logs: [...(s.logs ?? []), { id: newId("log"), t: Date.now(), type: "marker" }] });
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  };

  const openClock = () => {
    const s = state.session!;
    setSession({ ...s, syncs: [...(s.syncs ?? []), { method: "qr", id: newId("sync"), t: Date.now() }] });
    setScreen("clock");
  };

  const stop = async () => {
    await stopTracking();
    const s = state.session!;
    const track = readTrack();
    // Checked against the same schema the computer reads; the profile rides along for sync.
    const report = parseReport({ ...s, track });
    const json = JSON.stringify({ ...report, profile: state.profile }, null, 1);
    const day = new Date(s.createdAt);
    const name = `${s.event?.name ?? "Shooty"} ${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const file = writeReport(`${name} ${s.sessionId.slice(0, 4)}`, json);
    const entry = { file, name, at: s.createdAt, places: report.places.filter((p) => p.origin === "manual").length, points: track.length };
    update({ ...state, session: null, reports: [...state.reports, entry].slice(-20) });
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
          />
        );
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
        {/* The main camera's look for everything; the same app underneath. */}
        <ThemeProvider theme={theme}>
          <SafeAreaView style={[styles.root, { backgroundColor: theme.color.bg }]}>
            <StatusBar style="light" />
            <View style={styles.root}>{body()}</View>
          </SafeAreaView>
        </ThemeProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
