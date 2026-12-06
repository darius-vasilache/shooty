import { clampRadius, formatPosition, INTL_TAG, NAME_MAX } from "@shooty/core";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { Sheet, SheetActions, SheetButton } from "./brand/Sheet";
import { useBrand } from "./brand/Theme";
import { useI18n } from "./i18n";
import { watchHere } from "./location";

/** Good enough for a place: a venue is tens of metres across. */
const GOOD = 30;

/**
 * Saving where you are as one of your places: the GPS is followed live and its precision shown
 * (± m); Save waits for a precise fix, so the place lands where you really are. After 15 s it can
 * be saved anyway, marked as rough.
 */
export function PlaceCapture({ open, onClose, onSave }: { open: boolean; onClose(): void; onSave(place: { name: string; lat: number; lon: number; radiusMeters: number }): void }) {
  const { t, locale } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const [name, setName] = useState("");
  const [fix, setFix] = useState<{ lat: number; lon: number; accuracy: number | null } | null>(null);
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFix(null);
    setWaited(false);
    let stop = () => undefined as void;
    let alive = true;
    void watchHere((f) => alive && setFix(f)).then((s) => (alive ? (stop = s) : s()));
    const timer = setTimeout(() => setWaited(true), 15_000);
    return () => {
      alive = false;
      stop();
      clearTimeout(timer);
    };
  }, [open]);

  const accuracy = fix?.accuracy ?? null;
  const precise = accuracy !== null && accuracy <= GOOD;
  const canSave = !!fix && name.trim().length > 0 && (precise || waited);
  const status = !fix ? t("phone.capture.searching") : precise ? t("phone.capture.precise", { m: Math.round(accuracy!) }) : t("phone.capture.rough", { m: accuracy === null ? "?" : Math.round(accuracy) });

  const save = () => {
    if (!fix) return;
    onSave({ name: name.trim(), lat: fix.lat, lon: fix.lon, radiusMeters: clampRadius(Math.max(80, (accuracy ?? 50) * 2)) });
    setName("");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={t("phone.places.here")}>
      <TextInput maxLength={NAME_MAX}
        autoFocus
        value={name}
        onChangeText={setName}
        placeholder={t("common.name")}
        placeholderTextColor={c.fg3}
        returnKeyType="done"
        onSubmitEditing={() => canSave && save()}
        style={[styles.input, { color: c.fg, borderBottomColor: c.accent, fontFamily: theme.font.menu }]}
      />
      {/* How precise the position is now. */}
      <View style={styles.gps}>
        <View style={[styles.dot, { backgroundColor: precise ? "#30D158" : fix ? "#FFD60A" : c.fg3 }]} />
        <Text style={[styles.status, { color: c.fg2, fontFamily: theme.font.menu }]}>{status}</Text>
      </View>
      {fix ? <Text style={[styles.coords, { color: c.fg3, fontFamily: theme.font.numbers }]}>{formatPosition(fix, INTL_TAG[locale])}</Text> : null}
      <SheetActions>
        <SheetButton primary disabled={!canSave} onPress={save} label={precise || !fix ? t("phone.session.hereSave") : t("phone.capture.saveRough")} />
        <SheetButton onPress={onClose} label={t("phone.capture.cancel")} />
      </SheetActions>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  input: { fontSize: 20, borderBottomWidth: 2, paddingVertical: 10, marginHorizontal: 20 },
  gps: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingTop: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  status: { fontSize: 15, flexShrink: 1 },
  coords: { fontSize: 13, paddingHorizontal: 20, paddingTop: 4 },
});
