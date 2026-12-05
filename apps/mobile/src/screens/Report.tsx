import { StyleSheet, Text, View } from "react-native";
import { useI18n } from "../i18n";
import { space, type } from "../theme";
import { Action, Primary } from "../ui";

/** After Stop: the report is on the phone; send it to the computer (share sheet: AirDrop, Files…). */
export function Report({ name, places, points, onSend, onHome }: { name: string; places: number; points: number; onSend(): void; onHome(): void }) {
  const { t } = useI18n();
  return (
    <View style={styles.screen}>
      <Text style={type.hero}>{t("phone.report.title").toUpperCase()}</Text>
      <Text style={type.title}>{name}</Text>
      <Text style={[type.body, styles.text]}>
        {t("phone.report.text", { places: t("phone.report.places", { count: places }), points: t("phone.session.points", { count: points }) })}
      </Text>
      <View style={styles.foot}>
        <Primary onPress={onSend}>{t("phone.report.send")}</Primary>
        <Action onPress={onHome}>{t("phone.report.home")}</Action>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space[5], gap: space[4] },
  text: { opacity: 0.8 },
  foot: { marginTop: "auto", gap: space[4] },
});
