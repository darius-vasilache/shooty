import { StyleSheet, Text, View } from "react-native";
import { MenuButton, MenuNote, MenuRow } from "../brand/Menu";
import { cased, useBrand } from "../brand/Theme";
import { useI18n } from "../i18n";

/** After Stop: the report is on the phone; send it to the computer (share sheet: AirDrop, Files…). */
export function Report({ name, places, points, onSend, onHome }: { name: string; places: number; points: number; onSend(): void; onHome(): void }) {
  const { t } = useI18n();
  const theme = useBrand();
  return (
    <View style={[styles.screen, { backgroundColor: theme.color.bg }]}>
      <View style={styles.pad}>
        <Text style={[styles.title, { color: theme.color.fg, fontFamily: theme.font.display }]}>{cased(theme, t("phone.report.title"))}</Text>
      </View>
      <MenuRow label={name} />
      <MenuRow label={t("phone.page.places")} value={String(places)} />
      <MenuRow label={t("phone.report.points")} value={String(points)} />
      <View style={styles.pad}>
        <MenuNote>{t("phone.report.how")}</MenuNote>
      </View>
      <View style={styles.foot}>
        <MenuButton onPress={onSend}>{t("phone.report.send")}</MenuButton>
        <MenuRow label={t("phone.report.home")} chevron onPress={onHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 16 },
  pad: { paddingHorizontal: 16 },
  title: { fontSize: 26, marginBottom: 12 },
  foot: { marginTop: "auto", paddingBottom: 8 },
});
