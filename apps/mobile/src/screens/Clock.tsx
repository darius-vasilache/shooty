import { encodeSyncPayload } from "@shooty/core";
import { useKeepAwake } from "expo-keep-awake";
import { useEffect, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useI18n } from "../i18n";
import { QrCode } from "../QrCode";
import { font, space, type } from "../theme";
import { Action } from "../ui";

/**
 * The live clock each camera photographs: a QR with this session and the phone's time, redrawn
 * five times a second. The computer reads it from the photo and corrects that camera's clock.
 */
export function Clock({ sessionId, onDone }: { sessionId: string; onDone(): void }) {
  useKeepAwake();
  const { t, locale } = useI18n();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);
  const time = new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now);
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{t("phone.clock.title").toUpperCase()}</Text>
      <View style={styles.code}>
        <QrCode text={encodeSyncPayload({ sessionId, phoneTime: now })} size={Math.min(width - space[5] * 2, 420)} />
      </View>
      <Text style={styles.time}>{time}</Text>
      <Text style={[type.meta, styles.text]}>{t("phone.clock.text")}</Text>
      <View style={styles.foot}>
        <Action onPress={onDone}>{t("phone.clock.done")}</Action>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space[5], gap: space[4] },
  title: { ...type.title, fontSize: 20 },
  code: { alignItems: "center" },
  time: { fontFamily: font.display, fontSize: 36, color: "#fff", textAlign: "center", fontVariant: ["tabular-nums"] },
  text: { textAlign: "center" },
  foot: { marginTop: "auto", alignItems: "center" },
});
