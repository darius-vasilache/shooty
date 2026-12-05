import { decodeAvatar, DEFAULT_AVATAR, encodeAvatar, randomAvatar, setProfile, type ShootyProfile } from "@shooty/core";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Character } from "../Character";
import { useI18n } from "../i18n";
import { color, font, space, type } from "../theme";
import { Action, Label, Primary } from "../ui";

/**
 * First start (and "You and your character" later): the same profile as the computer's setup.
 * The welcome offers to take everything from the computer instead ("I already use Shooty").
 */
export function Setup({ profile, onChange, onDone, onSync, first }: { profile: ShootyProfile; onChange(p: ShootyProfile): void; onDone(): void; onSync(): void; first: boolean }) {
  const { t } = useI18n();
  const [welcome, setWelcome] = useState(first);
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;

  if (welcome) {
    return (
      <View style={styles.screen}>
        <View style={styles.center}>
          <Character avatar={avatar} scale={8} label={t("buddy.label")} />
        </View>
        <Text style={type.hero}>{t("phone.welcome.title").toUpperCase()}</Text>
        <Text style={[type.body, styles.lede]}>{t("phone.welcome.text")}</Text>
        <View style={styles.foot}>
          <Primary onPress={() => setWelcome(false)}>{t("phone.welcome.start")}</Primary>
          <Action onPress={onSync}>{t("phone.welcome.sync")}</Action>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text style={type.title}>{t("ob.you.title").toUpperCase()}</Text>
      <View style={styles.field}>
        <Label>{t("phone.you.name")}</Label>
        <TextInput
          style={styles.input}
          value={profile.name ?? ""}
          placeholder={t("phone.you.namePlaceholder")}
          placeholderTextColor={color.fg3}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="done"
          onChangeText={(name) => onChange(setProfile(profile, { name }))}
        />
      </View>
      <View style={styles.field}>
        <Label>{t("phone.you.character")}</Label>
        <View style={styles.center}>
          <Character avatar={avatar} scale={8} label={t("buddy.label")} />
        </View>
        <Text style={[type.meta, styles.code]}>{encodeAvatar(avatar)}</Text>
        <Action onPress={() => onChange(setProfile(profile, { avatar: encodeAvatar(randomAvatar()) }))}>{t("phone.you.surprise")}</Action>
      </View>
      <View style={styles.foot}>
        <Primary onPress={onDone}>{t("phone.you.done")}</Primary>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  screen: { flexGrow: 1, padding: space[5], gap: space[4] },
  center: { alignItems: "center", paddingVertical: space[5] },
  lede: { color: color.fg2 },
  foot: { marginTop: "auto", gap: space[4], paddingTop: space[5] },
  field: { gap: space[2], marginTop: space[4] },
  input: { fontFamily: font.display, fontSize: 22, color: color.fg, borderBottomWidth: 1, borderBottomColor: color.line, paddingVertical: space[2] },
  code: { textAlign: "center", fontFamily: font.label, letterSpacing: 2 },
});
