import * as Haptics from "expo-haptics";
import { useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { Glass } from "./Glass";
import { Icon, type IconName } from "./Icon";
import { cased, useBrand } from "./Theme";

export interface Action {
  key: string;
  icon: IconName;
  label: string;
  /** A count shown in the corner (markers so far…). */
  count?: number;
  onPress(): void;
  tone?: "rec" | "paused";
  /** Held down until the bar fills: the long action (Stop). A tap does onPress. */
  onHold?(): void;
  /** A second line under the label ("Hold to stop"). */
  hint?: string;
}

/** How long Stop must be held: long enough not to happen by accident, short enough not to annoy. */
const HOLD_MS = 1400;

/**
 * The recording button: a tap pauses (it turns yellow) or resumes; holding it fills a bar across
 * the button and, when full, stops the session. Let go early and nothing happens.
 */
function HoldButton({ a, radius }: { a: Action; radius: number }) {
  const theme = useBrand();
  const c = theme.color;
  const fill = useRef(new Animated.Value(0)).current;
  const started = useRef(0);
  const finished = useRef(false);
  const paused = a.tone === "paused";
  const bg = paused ? "#FFD60A" : c.rec;
  const ink = paused ? "#111" : "#fff";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.label}. ${a.hint ?? ""}`}
      accessibilityHint={a.hint}
      onPressIn={() => {
        started.current = Date.now();
        finished.current = false;
        Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start(({ finished: done }) => {
          if (!done) return;
          finished.current = true;
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
          fill.setValue(0);
          a.onHold?.();
        });
      }}
      onPressOut={() => {
        if (finished.current) return;
        fill.stopAnimation();
        Animated.timing(fill, { toValue: 0, duration: 160, useNativeDriver: false }).start();
      }}
      // A tap (released quickly, before the bar filled) pauses or resumes.
      onPress={() => {
        if (!finished.current && Date.now() - started.current < 400) a.onPress();
      }}
      style={styles.cell}
    >
      <View style={[styles.button, styles.raised, { backgroundColor: bg, borderColor: bg, borderWidth: 1, borderRadius: radius }]}>
        {/* The stop bar, filling from the left while held. */}
        <Animated.View pointerEvents="none" style={[styles.holdFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]} />
        <View style={styles.top}>
          <Icon name={a.icon} size={28} color={ink} />
        </View>
        <View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.label, { color: ink, fontFamily: theme.font.menuBold }]}>
            {cased(theme, a.label)}
          </Text>
          {a.hint ? (
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.hint, { color: ink, fontFamily: theme.font.menu }]}>
              {a.hint}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/**
 * The four things to do while shooting, as four big buttons that look like buttons: Liquid
 * Glass on iPhones that have it, a raised panel elsewhere; the main camera's type, corners and
 * accent; Stop in the recording red. Two by two, thumb-sized.
 */
export function Actions({ actions }: { actions: Action[] }) {
  const theme = useBrand();
  const c = theme.color;
  const radius = theme.radius;
  const rows = [actions.slice(0, 2), actions.slice(2, 4)];
  return (
    <View style={styles.grid}>
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((a) => {
            if (a.onHold) return <HoldButton key={a.key} a={a} radius={radius} />;
            const rec = a.tone === "rec";
            return (
              <Pressable key={a.key} accessibilityRole="button" accessibilityLabel={a.label} onPress={a.onPress} style={styles.cell}>
                {({ pressed }) => (
                  <Glass
                    tint={rec ? c.rec : pressed ? c.accent : undefined}
                    style={[styles.button, { borderRadius: radius }, pressed && styles.pressed]}
                    fallback={[{ backgroundColor: rec ? c.rec : pressed ? c.accent : "#1C1C1E", borderColor: rec ? c.rec : "#3A3A3C", borderWidth: 1 }, styles.raised]}
                  >
                    <View style={styles.top}>
                      <Icon name={a.icon} size={28} color={rec || (pressed && theme.id !== "nikon") ? "#fff" : pressed ? c.onAccent : c.fg} />
                      {a.count !== undefined ? (
                        <Text style={[styles.count, { color: rec ? "#fff" : c.accent, fontFamily: theme.font.numbers }]}>{a.count}</Text>
                      ) : null}
                    </View>
                    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.label, { color: rec ? "#fff" : c.fg, fontFamily: theme.font.menuBold }]}>
                      {cased(theme, a.label)}
                    </Text>
                  </Glass>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
  cell: { flex: 1 },
  button: { height: 92, paddingHorizontal: 16, paddingVertical: 14, justifyContent: "space-between", overflow: "hidden" },
  raised: { shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  pressed: { transform: [{ scale: 0.97 }] },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  count: { fontSize: 22 },
  label: { fontSize: 17 },
  hint: { fontSize: 12, opacity: 0.8, marginTop: 2 },
  holdFill: { position: "absolute", top: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.35)" },
});
