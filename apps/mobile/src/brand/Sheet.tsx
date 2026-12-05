import { useEffect, useRef, type ReactNode } from "react";
import { Animated, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { cased, useBrand } from "./Theme";

/**
 * The one sheet of the app: rises from the bottom, stays above the keyboard, and can be dragged
 * down to dismiss (or tapped outside), like the system's own. Used for saving a place,
 * renaming, what a scan found… Its buttons are SheetButton, all the same size.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose(): void; title?: string; children: ReactNode }) {
  const theme = useBrand();
  const c = theme.color;
  const y = useRef(new Animated.Value(800)).current;

  useEffect(() => {
    if (open) {
      y.setValue(800);
      Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 220 }).start();
    }
  }, [open, y]);

  const close = () => Animated.timing(y, { toValue: 800, duration: 180, useNativeDriver: true }).start(() => onClose());

  // Dragged down far or fast enough: it goes; otherwise it springs back.
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 1.1) close();
        else Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 220 }).start();
      },
    }),
  ).current;

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
        <Animated.View style={[styles.sheet, { backgroundColor: c.panel, borderTopColor: c.accent, borderTopLeftRadius: theme.radius, borderTopRightRadius: theme.radius, transform: [{ translateY: y }] }]}>
          <View {...pan.panHandlers} style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: c.fg3 }]} />
            {title ? <Text style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, title)}</Text> : null}
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * A button inside a sheet (or at the foot of a screen): full width, the same height for all;
 * "primary" in the accent, the others outlined. Cancel looks like a button too, not stray text.
 */
export function SheetButton({ label, onPress, primary, disabled, danger }: { label: string; onPress(): void; primary?: boolean; disabled?: boolean; danger?: boolean }) {
  const theme = useBrand();
  const c = theme.color;
  const fill = primary ? c.accent : danger ? c.rec : "transparent";
  const ink = primary ? c.onAccent : danger ? "#fff" : c.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: fill, borderColor: primary || danger ? fill : c.line, borderRadius: theme.radius }, (pressed || disabled) && { opacity: disabled ? 0.35 : 0.7 }]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.buttonText, { color: ink, fontFamily: theme.font.menuBold }]}>
        {cased(theme, label)}
      </Text>
    </Pressable>
  );
}

/** Buttons stacked at the bottom of a sheet, evenly spaced. */
export const SheetActions = ({ children }: { children: ReactNode }) => <View style={styles.actions}>{children}</View>;

const styles = StyleSheet.create({
  flex: { flex: 1, justifyContent: "flex-end" },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { borderTopWidth: 3, paddingBottom: 30 },
  handleArea: { paddingTop: 10, paddingBottom: 6, paddingHorizontal: 20, gap: 12 },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3 },
  title: { fontSize: 22 },
  actions: { gap: 10, paddingHorizontal: 20, paddingTop: 14 },
  button: { height: 52, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  buttonText: { fontSize: 16 },
});
