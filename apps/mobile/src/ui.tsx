import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { color, font, space, type } from "./theme";

/** The one red action of a screen: Michroma capitals on Rec red, an arrow. */
export function Primary({ children, onPress, disabled }: { children: string; onPress(): void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Text style={styles.primaryText}>{children.toUpperCase()}</Text>
      <Text style={styles.primaryText}>→</Text>
    </Pressable>
  );
}

/** A plain text link, as on the desktop: "Sync with the other device ›". */
export function Action({ children, onPress, disabled }: { children: string; onPress(): void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.action, (pressed || disabled) && styles.pressed]}>
      <Text style={type.body}>{children} ›</Text>
    </Pressable>
  );
}

export function Label({ children }: { children: string }) {
  return <Text style={type.label}>{children}</Text>;
}

/** A row on a thin line, like the desktop's lists. */
export function Row({ children, onPress, selected, style }: { children: ReactNode; onPress?(): void; selected?: boolean; style?: StyleProp<ViewStyle> }) {
  const body = <View style={[styles.row, style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

/** The small red dot that means "recording", as in the desktop's title bar. */
export const RecDot = () => <View style={styles.dot} />;

const styles = StyleSheet.create({
  primary: {
    backgroundColor: color.rec,
    minHeight: 56,
    paddingHorizontal: space[4],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  primaryText: { fontFamily: font.display, fontSize: 15, color: "#000" },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.6 },
  action: { paddingVertical: space[1] },
  row: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, paddingVertical: space[3], flexDirection: "row", alignItems: "center", gap: space[3] },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.rec },
});
