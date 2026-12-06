import { decodeAvatar, DEFAULT_AVATAR, type ReportInput, type ShootyProfile } from "@shooty/core";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Icon, type IconName } from "../brand/Icon";
import { Actions, type Action } from "../brand/Actions";
import { Glass } from "../brand/Glass";
import { cased, useBrand } from "../brand/Theme";
import { Character } from "../Character";
import { useI18n } from "../i18n";
import type { LocationAccess } from "../location";
import { useReducedMotion } from "../motion";

/**
 * While shooting, the phone looks like the camera's live view: REC and the running time at the
 * top, the counters on the right, a frame in the middle, and the quick menu along the bottom
 * (This place, Marker, Sync a camera, Stop), each in the main camera's style.
 */
export function Session({
  session,
  profile,
  points,
  access,
  onHere,
  onMarker,
  onClock,
  onStop,
  paused,
  onPause,
  onResume,
  onMenu,
}: {
  session: ReportInput;
  profile: ShootyProfile;
  points: number;
  access: LocationAccess | null;
  onHere(name: string): void;
  onMarker(): void;
  onClock(): void;
  onStop(): void;
  paused: boolean;
  onPause(): void;
  onResume(): void;
  /** The menu while recording keeps going (settings, places, event types). */
  onMenu(): void;
}) {
  const { t } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const [naming, setNaming] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [blink, setBlink] = useState(true);
  // With less motion the REC dot stays lit instead of blinking.
  const still = useReducedMotion();
  useEffect(() => {
    // Paused: the clock stands still and REC stops blinking.
    if (paused) return;
    const id = setInterval(() => {
      setNow(Date.now());
      setBlink((b) => !b);
    }, 1000);
    return () => clearInterval(id);
  }, [paused]);
  const elapsed = Math.max(0, Math.floor((now - session.createdAt) / 1000));
  const tc = [Math.floor(elapsed / 3600), Math.floor(elapsed / 60) % 60, elapsed % 60].map((n) => String(n).padStart(2, "0")).join(":");
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;
  const named = (session.places ?? []).filter((p) => p.origin === "manual");
  const markers = (session.logs ?? []).filter((l) => l.type === "marker").length;
  const syncs = (session.syncs ?? []).length;
  const gpsOk = access !== "denied";
  const num = { color: c.fg, fontFamily: theme.font.numbers };

  // The four things to do while shooting.
  const actions: Action[] = [
    { key: "here", icon: "pin", label: t("phone.session.here"), count: named.length, onPress: () => setNaming("") },
    { key: "marker", icon: "flag", label: t("phone.session.marker"), count: markers, onPress: onMarker },
    { key: "clock", icon: "qr", label: t("phone.session.clockShort"), count: syncs, onPress: onClock },
    // Tap: pause / resume (yellow while paused). Hold until the bar fills: stop.
    {
      key: "rec",
      icon: paused ? "shoot" : "pause",
      label: paused ? t("phone.session.resume") : t("phone.session.pause"),
      hint: t("phone.session.holdToStop"),
      tone: paused ? "paused" : "rec",
      onPress: paused ? onResume : onPause,
      onHold: onStop,
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      {/* Top of the live view: REC, running time; counters on the right. */}
      <View style={styles.top}>
        <View style={styles.rec}>
          <View style={[styles.dot, { backgroundColor: c.rec, opacity: blink || still ? 1 : 0.35 }]} />
          <Text style={[styles.recText, { color: c.rec, fontFamily: theme.font.label }]}>{paused ? t("phone.session.pausedTag") : t("phone.session.rec")}</Text>
          <Text style={[styles.tc, num]}>{tc}</Text>
        </View>
        <View style={styles.counters}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("phone.session.menu")} onPress={onMenu} hitSlop={8}>
            <Glass style={[styles.menuBtn, { borderRadius: theme.radius }]} fallback={{ backgroundColor: c.panel, borderColor: c.line, borderWidth: 1 }}>
              <Icon name="menu" size={20} color={c.fg} />
            </Glass>
          </Pressable>
          <Counter icon="pin" value={named.length} />
          <Counter icon="flag" value={markers} />
          <Counter icon="qr" value={syncs} />
          <Text style={[styles.gps, { color: gpsOk ? c.fg : c.rec, borderColor: gpsOk ? c.fg2 : c.rec, fontFamily: theme.font.label }]}>GPS</Text>
        </View>
      </View>

      {/* The frame: what's being recorded, the place now, the character at work. */}
      <View style={[styles.frame, theme.frame === "grid" && { borderColor: c.line, borderWidth: StyleSheet.hairlineWidth }]}>
        <FrameMarks />
        <Text style={[styles.event, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, session.event?.name ?? "Shooty")}</Text>
        <View style={styles.center}>
          <Character avatar={avatar} scale={7} mode="working" label={t("buddy.label")} />
        </View>
        <Text style={[styles.status, { color: c.fg2, fontFamily: theme.font.menu }]}>
          {access === "denied" ? t("phone.session.noLocation") : `${named.at(-1)?.name ? `${named.at(-1)!.name} · ` : ""}${t("phone.session.points", { count: points })}`}
        </Text>
      </View>

      {naming !== null ? (
        <View style={[styles.sheet, { backgroundColor: c.panel, borderTopColor: c.accent }]}>
          <Text style={[styles.sheetTitle, { color: c.fg2, fontFamily: theme.font.label }]}>{cased(theme, t("phone.session.hereName"))}</Text>
          <TextInput
            autoFocus
            value={naming}
            onChangeText={setNaming}
            returnKeyType="done"
            style={[styles.sheetInput, { color: c.fg, fontFamily: theme.font.menu, borderBottomColor: c.accent }]}
            onSubmitEditing={() => {
              if (naming.trim()) onHere(naming.trim());
              setNaming(null);
            }}
          />
          <View style={styles.sheetRow}>
            <Text accessibilityRole="button" onPress={() => setNaming(null)} style={[styles.sheetCancel, { color: c.fg2, fontFamily: theme.font.menu }]}>
              {t("phone.session.keepGoing")}
            </Text>
            <Text
              accessibilityRole="button"
              onPress={() => {
                if (naming.trim()) onHere(naming.trim());
                setNaming(null);
              }}
              style={[styles.sheetSave, { color: c.onAccent, backgroundColor: c.accent, fontFamily: theme.font.menuBold, opacity: naming.trim() ? 1 : 0.4, borderRadius: theme.radius }]}
            >
              {t("phone.session.hereSave")}
            </Text>
          </View>
        </View>
      ) : (
        <Actions actions={actions} />
      )}
    </View>
  );
}

function Counter({ icon, value }: { icon: IconName; value: number }) {
  const theme = useBrand();
  return (
    <View style={styles.counter}>
      <Icon name={icon} size={14} color={theme.color.fg2} />
      <Text style={[styles.counterText, { color: theme.color.fg, fontFamily: theme.font.numbers }]}>{value}</Text>
    </View>
  );
}

/** Corner marks or a focus bracket, as the main camera draws its live view. */
function FrameMarks() {
  const theme = useBrand();
  const col = theme.color.fg;
  if (theme.frame === "none" || theme.frame === "grid") {
    return theme.frame === "grid" ? (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {[1, 2].map((i) => (
          <View key={`v${i}`} style={{ position: "absolute", top: 0, bottom: 0, left: `${(i * 100) / 3}%`, width: StyleSheet.hairlineWidth, backgroundColor: theme.color.line }} />
        ))}
        {[1, 2].map((i) => (
          <View key={`h${i}`} style={{ position: "absolute", left: 0, right: 0, top: `${(i * 100) / 3}%`, height: StyleSheet.hairlineWidth, backgroundColor: theme.color.line }} />
        ))}
      </View>
    ) : null;
  }
  const size = theme.frame === "corners" ? 22 : 14;
  const w = 2;
  const corner = (pos: object, h: object, v: object) => (
    <View pointerEvents="none" style={[{ position: "absolute", width: size, height: size }, pos]}>
      <View style={[{ position: "absolute", width: size, height: w, backgroundColor: col }, h]} />
      <View style={[{ position: "absolute", width: w, height: size, backgroundColor: col }, v]} />
    </View>
  );
  const inset = theme.frame === "corners" ? 0 : "28%";
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, theme.frame === "brackets" && { top: "30%", bottom: "30%", left: inset, right: inset }]}>
      {corner({ top: 0, left: 0 }, { top: 0 }, { left: 0 })}
      {corner({ top: 0, right: 0 }, { top: 0 }, { right: 0 })}
      {corner({ bottom: 0, left: 0 }, { bottom: 0 }, { left: 0 })}
      {corner({ bottom: 0, right: 0 }, { bottom: 0 }, { right: 0 })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 12, gap: 12 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  rec: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  recText: { fontSize: 15, letterSpacing: 1 },
  tc: { fontSize: 22, fontVariant: ["tabular-nums"] },
  counters: { flexDirection: "row", alignItems: "center", gap: 12 },
  menuBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  counter: { flexDirection: "row", alignItems: "center", gap: 4 },
  counterText: { fontSize: 15, fontVariant: ["tabular-nums"] },
  gps: { fontSize: 11, borderWidth: 1, paddingHorizontal: 4, paddingVertical: 1 },
  frame: { flex: 1, justifyContent: "space-between", padding: 18 },
  event: { fontSize: 18 },
  center: { alignItems: "center" },
  status: { fontSize: 14, textAlign: "center" },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, height: 84, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 4 },
  tileText: { fontSize: 13 },
  sheet: { borderTopWidth: 3, padding: 16, gap: 8 },
  sheetTitle: { fontSize: 13, letterSpacing: 1 },
  sheetInput: { fontSize: 20, borderBottomWidth: 2, paddingVertical: 8 },
  sheetRow: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 20, paddingTop: 6 },
  sheetCancel: { fontSize: 16, paddingVertical: 10 },
  sheetSave: { fontSize: 16, paddingVertical: 10, paddingHorizontal: 22, overflow: "hidden" },
});
