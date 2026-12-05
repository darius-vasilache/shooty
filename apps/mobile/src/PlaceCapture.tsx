import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { MenuButton } from "./brand/Menu";
import { cased, useBrand } from "./brand/Theme";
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
  const { t } = useI18n();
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

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: c.panel, borderTopColor: c.accent }]}>
          <Text style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, t("phone.places.here"))}</Text>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            placeholder={t("desktop.place.name")}
            placeholderTextColor={c.fg3}
            style={[styles.input, { color: c.fg, borderBottomColor: c.accent, fontFamily: theme.font.menu }]}
          />
          {/* How precise the position is now. */}
          <View style={styles.gps}>
            <View style={[styles.dot, { backgroundColor: precise ? "#30D158" : fix ? "#FFD60A" : c.fg3 }]} />
            <Text style={[styles.status, { color: c.fg2, fontFamily: theme.font.menu }]}>{status}</Text>
          </View>
          {fix ? <Text style={[styles.coords, { color: c.fg3, fontFamily: theme.font.numbers }]}>{`${fix.lat.toFixed(5)}, ${fix.lon.toFixed(5)}`}</Text> : null}
          <MenuButton
            disabled={!canSave}
            onPress={() => {
              if (!fix) return;
              onSave({ name: name.trim(), lat: fix.lat, lon: fix.lon, radiusMeters: Math.max(80, Math.round((accuracy ?? 50) * 2)) });
              setName("");
              onClose();
            }}
          >
            {precise || !fix ? t("phone.session.hereSave") : t("phone.capture.saveRough")}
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
  gps: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingTop: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  status: { fontSize: 15 },
  coords: { fontSize: 13, paddingHorizontal: 20 },
  cancel: { alignItems: "center", paddingVertical: 8 },
});
