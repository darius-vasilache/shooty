import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { MenuButton } from "./brand/Menu";
import { cased, useBrand } from "./brand/Theme";
import { useI18n } from "./i18n";

/** A name to change, in a sheet that rises with the keyboard (iOS and Android alike). */
export function RenameSheet({ value, title, onClose, onSave }: { value: string | null; title: string; onClose(): void; onSave(name: string): void }) {
  const { t } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const [name, setName] = useState(value ?? "");
  useEffect(() => setName(value ?? ""), [value]);
  return (
    <Modal visible={value !== null} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: c.panel, borderTopColor: c.accent }]}>
          <Text style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, title)}</Text>
          <TextInput autoFocus value={name} onChangeText={setName} selectTextOnFocus returnKeyType="done" onSubmitEditing={() => onSave(name)} style={[styles.input, { color: c.fg, borderBottomColor: c.accent, fontFamily: theme.font.menu }]} />
          <MenuButton disabled={!name.trim()} onPress={() => onSave(name)}>
            {t("eventTypes.save")}
          </MenuButton>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancel}>
            <Text style={{ color: c.fg2, fontFamily: theme.font.menu, fontSize: 16 }}>{t("phone.capture.cancel")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { borderTopWidth: 3, paddingTop: 20, paddingBottom: 36, gap: 10 },
  title: { fontSize: 22, paddingHorizontal: 20 },
  input: { fontSize: 20, borderBottomWidth: 2, paddingVertical: 10, marginHorizontal: 20 },
  cancel: { alignItems: "center", paddingVertical: 8 },
});
