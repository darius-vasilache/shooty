import { decodeAvatar, DEFAULT_AVATAR, type ReportInput, type ShootyProfile } from "@shooty/core";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Character } from "../Character";
import { useI18n } from "../i18n";
import type { LocationAccess } from "../location";
import { color, font, space, type } from "../theme";
import { Action, Label, Primary, RecDot, Row } from "../ui";

/** While shooting: recording since…, how many places noted; This place, Marker, Sync a camera, Stop. */
export function Session({
  session,
  profile,
  points,
  access,
  onHere,
  onMarker,
  onClock,
  onStop,
}: {
  session: ReportInput;
  profile: ShootyProfile;
  points: number;
  access: LocationAccess | null;
  onHere(name: string): void;
  onMarker(): void;
  onClock(): void;
  onStop(): void;
}) {
  const { t, locale } = useI18n();
  const [naming, setNaming] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const time = (ms: number) => new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", { hour: "2-digit", minute: "2-digit" }).format(ms);
  const elapsed = Math.max(0, Math.floor((now - session.createdAt) / 1000));
  const hms = [Math.floor(elapsed / 3600), Math.floor(elapsed / 60) % 60, elapsed % 60].map((n) => String(n).padStart(2, "0")).join(":");
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;
  const places = (session.places ?? []).filter((p) => p.origin === "manual");

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={styles.rec}>
        <RecDot />
        <Text style={[type.label, styles.recText]}>{t("phone.session.rec")}</Text>
        <Text style={type.meta}>{t("phone.session.since", { time: time(session.createdAt) })}</Text>
      </View>
      <Text style={type.title}>{(session.event?.name ?? "Shooty").toUpperCase()}</Text>
      <Text style={styles.clock}>{hms}</Text>
      <View style={styles.center}>
        <Character avatar={avatar} scale={6} mode="working" label={t("buddy.label")} />
      </View>
      <Text style={type.meta}>{access === "denied" ? t("phone.session.noLocation") : t("phone.session.points", { count: points })}</Text>

      {naming === null ? (
        <View style={styles.actions}>
          <Action onPress={() => setNaming("")}>{t("phone.session.here")}</Action>
          <Action onPress={onMarker}>{t("phone.session.marker")}</Action>
          <Action onPress={onClock}>{t("phone.session.clock")}</Action>
        </View>
      ) : (
        <View style={styles.field}>
          <Label>{t("phone.session.hereName")}</Label>
          <TextInput
            autoFocus
            style={styles.input}
            value={naming}
            onChangeText={setNaming}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (naming.trim()) onHere(naming.trim());
              setNaming(null);
            }}
          />
          <Action
            onPress={() => {
              if (naming.trim()) onHere(naming.trim());
              setNaming(null);
            }}
          >
            {t("phone.session.hereSave")}
          </Action>
        </View>
      )}

      {places.length > 0 && (
        <View style={styles.section}>
          <Label>{t("phone.session.places")}</Label>
          {places.map((p) => (
            <Row key={p.id}>
              <Text style={type.body}>{p.name}</Text>
            </Row>
          ))}
        </View>
      )}

      <View style={styles.foot}>
        <Primary
          onPress={() =>
            Alert.alert(t("phone.session.stopConfirm"), undefined, [
              { text: t("phone.session.keepGoing"), style: "cancel" },
              { text: t("phone.session.stop"), style: "destructive", onPress: onStop },
            ])
          }
        >
          {t("phone.session.stop")}
        </Primary>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  screen: { flexGrow: 1, padding: space[5], gap: space[3] },
  rec: { flexDirection: "row", alignItems: "center", gap: space[2] },
  recText: { color: color.rec },
  clock: { fontFamily: font.display, fontSize: 48, color: color.fg, fontVariant: ["tabular-nums"] },
  center: { alignItems: "center", paddingVertical: space[3] },
  actions: { gap: space[1], marginTop: space[3] },
  field: { gap: space[2], marginTop: space[3] },
  input: { fontFamily: font.body, fontSize: 18, color: color.fg, borderBottomWidth: 1, borderBottomColor: color.rec, paddingVertical: space[2] },
  section: { marginTop: space[4], gap: space[2] },
  foot: { marginTop: "auto", paddingTop: space[5] },
});
