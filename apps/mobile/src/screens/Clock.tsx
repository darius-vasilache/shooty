import { encodeSyncPayload } from "@shooty/core";
import { useKeepAwake } from "expo-keep-awake";
import { useEffect, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { MenuButton, MenuNote } from "../brand/Menu";
import { cased, useBrand } from "../brand/Theme";
import { useI18n } from "../i18n";
import { QrCode } from "../QrCode";

/**
 * The live clock each camera photographs: a QR with this session and the phone's time, redrawn
 * five times a second, screen kept on. The code itself is plain black on white in every theme:
 * it's what the camera has to read.
 */
export function Clock({ sessionId, onDone }: { sessionId: string; onDone(): void }) {
  useKeepAwake();
  const { t, locale } = useI18n();
  const theme = useBrand();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);
  const time = new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now);
  return (
    <View style={[styles.screen, { backgroundColor: theme.color.bg }]}>
      <Text style={[styles.title, { color: theme.color.fg, fontFamily: theme.font.display }]}>{cased(theme, t("phone.clock.title"))}</Text>
      <View style={styles.code}>
        <QrCode text={encodeSyncPayload({ sessionId, phoneTime: now })} size={Math.min(width - 32, 420)} />
      </View>
      <Text style={[styles.time, { color: theme.color.fg, fontFamily: theme.font.numbers }]}>{time}</Text>
      <View style={styles.pad}>
        <MenuNote>{t("phone.clock.text")}</MenuNote>
      </View>
      <View style={styles.foot}>
        <MenuButton icon="check" onPress={onDone}>
          {t("phone.clock.done")}
        </MenuButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 16, gap: 12 },
  title: { fontSize: 20, paddingHorizontal: 16 },
  code: { alignItems: "center" },
  time: { fontSize: 40, textAlign: "center", fontVariant: ["tabular-nums"] },
  pad: { paddingHorizontal: 16 },
  foot: { marginTop: "auto" },
});
