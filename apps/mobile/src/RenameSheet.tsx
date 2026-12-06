import { NAME_MAX } from "@shooty/core";
import { useEffect, useState } from "react";
import { StyleSheet, TextInput } from "react-native";
import { Sheet, SheetActions, SheetButton } from "./brand/Sheet";
import { useBrand } from "./brand/Theme";
import { useI18n } from "./i18n";

/** A name to change, in the app's sheet (above the keyboard, dragged down to cancel). */
export function RenameSheet({ value, title, onClose, onSave }: { value: string | null; title: string; onClose(): void; onSave(name: string): void }) {
  const { t } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const [name, setName] = useState(value ?? "");
  useEffect(() => setName(value ?? ""), [value]);
  return (
    <Sheet open={value !== null} onClose={onClose} title={title}>
      <TextInput maxLength={NAME_MAX} autoFocus value={name} onChangeText={setName} selectTextOnFocus returnKeyType="done" onSubmitEditing={() => onSave(name)} style={[styles.input, { color: c.fg, borderBottomColor: c.accent, fontFamily: theme.font.menu }]} />
      <SheetActions>
        <SheetButton primary disabled={!name.trim()} onPress={() => onSave(name)} label={t("eventTypes.save")} />
        <SheetButton onPress={onClose} label={t("phone.capture.cancel")} />
      </SheetActions>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  input: { fontSize: 20, borderBottomWidth: 2, paddingVertical: 10, marginHorizontal: 20 },
});
