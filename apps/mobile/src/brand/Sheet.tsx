import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Keyboard, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useI18n } from "../i18n";
import { useReducedMotion } from "../motion";
import { cased, useBrand } from "./Theme";

/**
 * The one sheet of the app: rises from the bottom, stays above the keyboard, and can be dragged
 * down to dismiss (or tapped outside), like the system's own. Used for saving a place,
 * renaming, what a scan found… Its buttons are SheetButton, all the same size.
 */
export function Sheet(props: { open: boolean; onClose(): void; title?: string; children: ReactNode }) {
  return Platform.OS === "ios" ? <NativeSheet {...props} /> : <DrawnSheet {...props} />;
}

/**
 * iPhone: the system's own sheet (the one Apple's apps use). iOS drags it, dismisses it with a
 * swipe down, keeps it above the keyboard, and gives it Liquid Glass on iOS 26; nothing here
 * imitates that by hand.
 */
function NativeSheet({ open, onClose, title, children }: { open: boolean; onClose(): void; title?: string; children: ReactNode }) {
  const theme = useBrand();
  const c = theme.color;
  const still = useReducedMotion();
  return (
    <Modal visible={open} presentationStyle="pageSheet" animationType={still ? "none" : "slide"} allowSwipeDismissal onRequestClose={onClose}>
      <View style={[styles.native, { backgroundColor: c.panel }]}>
        <View style={styles.handleArea}>
          <View style={[styles.handle, { backgroundColor: c.fg3 }]} />
          {title ? <Text style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, title)}</Text> : null}
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.nativeBody}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Android: a sheet drawn here, dragged from anywhere, above the keyboard. */
function DrawnSheet({ open, onClose, title, children }: { open: boolean; onClose(): void; title?: string; children: ReactNode }) {
  const theme = useBrand();
  const c = theme.color;
  const { t } = useI18n();
  const { height } = useWindowDimensions();
  const y = useRef(new Animated.Value(height)).current;
  const [shown, setShown] = useState(open);
  // Less motion: the sheet is there or gone at once; dragging it still follows the finger.
  const still = useReducedMotion();
  const stillRef = useRef(still);
  stillRef.current = still;

  // In: a soft spring from below. Out: follows the finger's speed, then the sheet is gone.
  useEffect(() => {
    if (open) {
      setShown(true);
      if (still) return y.setValue(0);
      y.setValue(height);
      Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 26, stiffness: 260, mass: 0.9 }).start();
    } else if (still) {
      setShown(false);
    } else {
      // Closed from outside (saved, cancelled): slide away, then go.
      Animated.timing(y, { toValue: height, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => setShown(false));
    }
  }, [open, y, height, still]);
  const close = (velocity = 0) => {
    if (stillRef.current) {
      y.setValue(height);
      return onClose();
    }
    Animated.timing(y, { toValue: height, duration: Math.max(120, 260 - velocity * 60), easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => onClose());
  };
  const back = (velocity = 0) =>
    stillRef.current ? y.setValue(0) : Animated.spring(y, { toValue: 0, velocity, useNativeDriver: true, damping: 24, stiffness: 300 }).start();

  // The whole sheet can be dragged: down it follows the finger, up it resists a little; let go
  // far or fast enough and it goes, otherwise it springs back.
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
      onPanResponderGrant: () => {
        Keyboard.dismiss();
        y.stopAnimation();
      },
      onPanResponderMove: (_, g) => y.setValue(g.dy > 0 ? g.dy : -Math.sqrt(-g.dy) * 4),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 0.9) close(g.vy);
        else back(g.vy);
      },
      onPanResponderTerminate: () => back(),
    }),
  ).current;

  // The shade behind fades with the sheet as it's dragged away.
  const shade = y.interpolate({ inputRange: [0, height * 0.6], outputRange: [1, 0], extrapolate: "clamp" });

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={() => close()}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Animated.View style={[styles.backdrop, { opacity: shade }]}>
          <Pressable style={styles.fill} onPress={() => close()} accessibilityLabel={t("common.close")} />
        </Animated.View>
        <Animated.View
          {...pan.panHandlers}
          style={[styles.sheet, { backgroundColor: c.panel, borderTopColor: c.accent, borderTopLeftRadius: theme.radius, borderTopRightRadius: theme.radius, transform: [{ translateY: y }] }]}
        >
          <View style={styles.handleArea}>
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
  native: { flex: 1 },
  nativeBody: { paddingBottom: 40 },
  flex: { flex: 1, justifyContent: "flex-end" },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  fill: { flex: 1 },
  sheet: { borderTopWidth: 3, paddingBottom: 30 },
  handleArea: { paddingTop: 10, paddingBottom: 6, paddingHorizontal: 20, gap: 12 },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3 },
  title: { fontSize: 22 },
  actions: { gap: 10, paddingHorizontal: 20, paddingTop: 14 },
  button: { height: 52, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  buttonText: { fontSize: 16 },
});
