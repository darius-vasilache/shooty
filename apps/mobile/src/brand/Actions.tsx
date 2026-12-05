import { Pressable, StyleSheet, Text, View } from "react-native";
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
  tone?: "rec";
}

/**
 * The four things to do while shooting, as four big buttons that look like buttons: Liquid
 * Glass on iPhones that have it, a raised panel elsewhere; the main camera's type, corners and
 * accent; Stop in the recording red. Two by two, thumb-sized.
 */
export function Actions({ actions }: { actions: Action[] }) {
  const theme = useBrand();
  const c = theme.color;
  const radius = theme.id === "shooty" ? 14 : Math.max(theme.radius, 8);
  const rows = [actions.slice(0, 2), actions.slice(2, 4)];
  return (
    <View style={styles.grid}>
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((a) => {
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
});
