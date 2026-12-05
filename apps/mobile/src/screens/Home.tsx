import { builtInPresets, decodeAvatar, DEFAULT_AVATAR, type EventPreset, type ShootyProfile } from "@shooty/core";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Character } from "../Character";
import { useI18n } from "../i18n";
import type { PhoneState } from "../store";
import { color, space, type } from "../theme";
import { Action, Label, Primary, Row } from "../ui";

/** Pick what you're shooting and press Start; reports waiting to be sent; sync and profile. */
export function Home({
  profile,
  reports,
  onStart,
  onShare,
  onSync,
  onProfile,
}: {
  profile: ShootyProfile;
  reports: PhoneState["reports"];
  onStart(preset: EventPreset): void;
  onShare(file: string): void;
  onSync(): void;
  onProfile(): void;
}) {
  const { t, locale } = useI18n();
  const presets = builtInPresets(locale);
  const [picked, setPicked] = useState(presets[0]!.id);
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;
  const fmt = new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screen}>
      <View style={styles.head}>
        <Text style={[type.title, styles.greeting]}>{(profile.name ? t("phone.home.greeting", { name: profile.name }) : t("phone.home.greetingAnon")).toUpperCase()}</Text>
        <Character avatar={avatar} scale={3} label={t("buddy.label")} />
      </View>

      <Label>{t("phone.home.pick")}</Label>
      <View>
        {presets.map((p) => (
          <Row key={p.id} onPress={() => setPicked(p.id)} selected={picked === p.id}>
            <View style={[styles.radio, picked === p.id && styles.radioOn]} />
            <View style={styles.flex}>
              <Text style={type.body}>{p.name}</Text>
              {p.description ? <Text style={type.meta}>{p.description}</Text> : null}
            </View>
          </Row>
        ))}
      </View>
      <Primary onPress={() => onStart(presets.find((p) => p.id === picked)!)}>{t("phone.home.start")}</Primary>

      <View style={styles.section}>
        <Label>{t("phone.home.reports")}</Label>
        {reports.length === 0 ? (
          <Text style={type.meta}>{t("phone.home.noReports")}</Text>
        ) : (
          [...reports].reverse().map((r) => (
            <Row key={r.file}>
              <View style={styles.flex}>
                <Text style={type.body}>{r.name}</Text>
                <Text style={type.meta}>
                  {fmt.format(r.at)} · {t("phone.report.places", { count: r.places })}
                </Text>
              </View>
              <Action onPress={() => onShare(r.file)}>{t("phone.report.send")}</Action>
            </Row>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Action onPress={onSync}>{t("phone.home.sync")}</Action>
        <Action onPress={onProfile}>{t("phone.home.profile")}</Action>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  screen: { padding: space[5], gap: space[4] },
  head: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: space[3] },
  greeting: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: color.fg3 },
  radioOn: { borderColor: color.rec, backgroundColor: color.rec },
  section: { marginTop: space[5], gap: space[2] },
});
