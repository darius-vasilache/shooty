import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useI18n } from "../i18n";
import { useReducedMotion } from "../motion";
import { Glass } from "./Glass";
import { Icon, type IconName } from "./Icon";
import { cased, useBrand } from "./Theme";

export interface ContextAction {
  label: string;
  icon: IconName;
  onPress(): void;
  danger?: boolean;
}

/**
 * The menu a long press opens, right where the finger was (not in the middle of the screen),
 * in the look's type and corners; Liquid Glass where the phone has it.
 */
export function ContextMenu({ at, title, actions, onClose }: { at: number | null; title?: string; actions: ContextAction[]; onClose(): void }) {
  const theme = useBrand();
  const c = theme.color;
  const { t } = useI18n();
  const still = useReducedMotion();
  const { height } = useWindowDimensions();
  const boxHeight = 52 * actions.length + (title ? 40 : 0);
  const top = at === null ? 0 : Math.max(60, Math.min(at + 12, height - boxHeight - 40));
  return (
    <Modal visible={at !== null} transparent animationType={still ? "none" : "fade"} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t("common.close")} />
      <View style={[styles.box, { top }]}>
        <Glass style={[styles.panel, { borderRadius: theme.radius }]} fallback={{ backgroundColor: c.panel, borderColor: c.line, borderWidth: 1 }}>
          {title ? (
            <Text numberOfLines={1} style={[styles.title, { color: c.fg2, fontFamily: theme.font.menu, borderBottomColor: c.line }]}>
              {title}
            </Text>
          ) : null}
          {actions.map((a, i) => (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              onPress={() => {
                onClose();
                a.onPress();
              }}
              style={({ pressed }) => [styles.item, i > 0 && { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth }, pressed && { backgroundColor: c.accent }]}
            >
              {({ pressed }) => (
                <>
                  <Text style={[styles.label, { color: pressed ? c.onAccent : a.danger ? c.rec : c.fg, fontFamily: theme.font.menu }]}>{cased(theme, a.label)}</Text>
                  <Icon name={a.icon} size={18} color={pressed ? c.onAccent : a.danger ? c.rec : c.fg2} />
                </>
              )}
            </Pressable>
          ))}
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)" },
  box: { position: "absolute", right: 16, width: 250 },
  panel: { overflow: "hidden" },
  title: { fontSize: 13, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  item: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 },
  label: { fontSize: 17 },
});
