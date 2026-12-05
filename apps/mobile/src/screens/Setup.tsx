import { CAMERA_BRANDS, decodeAvatar, DEFAULT_AVATAR, EDITORS, live, removeItem, setProfile, upsertItem, type ProfileMember, type ProfilePlace, type ShootyProfile } from "@shooty/core";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { MenuButton, MenuNote, MenuRow } from "../brand/Menu";
import { cased, useBrand } from "../brand/Theme";
import { THEMES } from "../brand/themes";
import { Character } from "../Character";
import { CharacterEditor } from "../CharacterEditor";
import { useI18n } from "../i18n";
import { here } from "../location";

const STEPS = ["welcome", "you", "work", "cameras", "places", "editor", "done"] as const;
type Step = (typeof STEPS)[number];

/**
 * First start: the same steps as on the computer (you, how you work, your cameras, your places,
 * where you edit), in any order of devices: a profile already on the computer can be scanned in
 * instead. Picking the main camera dresses the whole app like it, right away.
 */
export function Setup({ profile, onChange, onDone, onSync }: { profile: ShootyProfile; onChange(p: ShootyProfile): void; onDone(): void; onSync(): void }) {
  const { t } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const [step, setStep] = useState<Step>("welcome");
  const [newMember, setNewMember] = useState("");
  const [placeName, setPlaceName] = useState("");
  const [locating, setLocating] = useState(false);
  const index = STEPS.indexOf(step);
  const go = (d: number) => setStep(STEPS[Math.min(STEPS.length - 1, Math.max(0, index + d))]!);
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;
  const brands = profile.brands ?? [];
  const main = brands[0];
  const members = live(profile.team);
  const places = live(profile.places);
  const title = (text: string) => <Text style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, text)}</Text>;
  const input = { color: c.fg, borderBottomColor: c.accent, fontFamily: theme.font.menu };

  const body = () => {
    switch (step) {
      case "welcome":
        return (
          <View style={styles.welcome}>
            <Character avatar={avatar} scale={9} label={t("buddy.label")} />
            <Text style={[styles.hero, { color: c.fg, fontFamily: theme.font.display }]}>SHOOTY</Text>
            <MenuNote>{t("phone.welcome.text")}</MenuNote>
          </View>
        );
      case "you":
        return (
          <>
            {title(t("ob.you.title"))}
            <TextInput
              style={[styles.input, input]}
              value={profile.name ?? ""}
              placeholder={t("ob.you.namePlaceholder")}
              placeholderTextColor={c.fg3}
              autoCorrect={false}
              autoCapitalize="words"
              onChangeText={(name) => onChange(setProfile(profile, { name }))}
            />
            <MenuRow
              label={t("settings.language")}
              value={profile.locale === "ro" ? "Română" : profile.locale === "en" ? "English" : t("settings.language.auto")}
              onPress={() => onChange(setProfile(profile, { locale: profile.locale === "ro" ? "en" : profile.locale === "en" ? "system" : "ro" }))}
            />
            <CharacterEditor profile={profile} onChange={onChange} />
          </>
        );
      case "work":
        return (
          <>
            {title(t("ob.work.title"))}
            <MenuRow label={t("ob.work.alone")} detail={t("ob.work.alone.hint")} choice picked={profile.work !== "team"} selected={profile.work !== "team"} onPress={() => onChange(setProfile(profile, { work: "alone" }))} />
            <MenuRow label={t("ob.work.team")} detail={t("ob.work.team.hint")} choice picked={profile.work === "team"} selected={profile.work === "team"} onPress={() => onChange(setProfile(profile, { work: "team" }))} />
            {profile.work === "team" && (
              <>
                <Text style={[styles.sub, { color: c.fg2, fontFamily: theme.font.label }]}>{cased(theme, t("ob.work.members"))}</Text>
                {members.map((m) => (
                  <MenuRow key={m.id} label={m.name} value="×" onPress={() => onChange({ ...profile, team: removeItem(profile.team, m.id) })} />
                ))}
                <TextInput
                  style={[styles.input, input]}
                  value={newMember}
                  placeholder={t("ob.work.memberName")}
                  placeholderTextColor={c.fg3}
                  returnKeyType="done"
                  onChangeText={setNewMember}
                  onSubmitEditing={() => {
                    if (!newMember.trim()) return;
                    onChange({ ...profile, team: upsertItem<ProfileMember>(profile.team, { id: `m-${Date.now().toString(36)}`, name: newMember.trim() }) });
                    setNewMember("");
                  }}
                />
              </>
            )}
          </>
        );
      case "cameras":
        return (
          <>
            {title(t("phone.cameras.main"))}
            <MenuNote>{t("phone.cameras.mainHint")}</MenuNote>
            {CAMERA_BRANDS.filter((b) => b !== "other").map((b) => (
              <MenuRow
                key={b}
                label={t(`brand.${b}`)}
                value={b in THEMES ? t("phone.cameras.ownLook") : undefined}
                choice
                picked={main === b}
                selected={main === b}
                onPress={() => onChange(setProfile(profile, { brands: [b, ...brands.filter((x) => x !== b)] }))}
              />
            ))}
            {main && (
              <>
                <Text style={[styles.sub, { color: c.fg2, fontFamily: theme.font.label }]}>{cased(theme, t("phone.cameras.also"))}</Text>
                <View style={styles.chips}>
                  {CAMERA_BRANDS.filter((b) => b !== main).map((b) => {
                    const on = brands.includes(b);
                    return (
                      <Text
                        key={b}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        onPress={() => onChange(setProfile(profile, { brands: on ? brands.filter((x) => x !== b) : [...brands, b] }))}
                        style={[styles.chip, { color: on ? c.onAccent : c.fg2, backgroundColor: on ? c.accent : c.panel, borderRadius: theme.radius, fontFamily: theme.font.menu }]}
                      >
                        {t(`brand.${b}`)}
                      </Text>
                    );
                  })}
                </View>
              </>
            )}
          </>
        );
      case "places":
        return (
          <>
            {title(t("ob.places.title"))}
            <MenuNote>{t("ob.places.text")}</MenuNote>
            {places.map((p) => (
              <MenuRow key={p.id} label={p.name} detail={p.lat !== undefined ? `${p.lat.toFixed(4)}, ${p.lon!.toFixed(4)}` : t("ob.places.noPosition")} value="×" onPress={() => onChange({ ...profile, places: removeItem(profile.places, p.id) })} />
            ))}
            <TextInput style={[styles.input, input]} value={placeName} placeholder={t("desktop.place.name")} placeholderTextColor={c.fg3} onChangeText={setPlaceName} />
            <MenuRow
              icon="pin"
              label={locating ? "…" : t("phone.places.here")}
              onPress={async () => {
                if (!placeName.trim() || locating) return;
                setLocating(true);
                const at = await here();
                setLocating(false);
                onChange({ ...profile, places: upsertItem<ProfilePlace>(profile.places, { id: `p-${Date.now().toString(36)}`, name: placeName.trim(), radiusMeters: 150, ...(at ? { lat: at.lat, lon: at.lon } : {}) }) });
                setPlaceName("");
              }}
            />
          </>
        );
      case "editor":
        return (
          <>
            {title(t("ob.editor.title"))}
            <MenuNote>{t("ob.editor.text")}</MenuNote>
            {EDITORS.map((e) => (
              <MenuRow key={e} label={t(`editor.${e}`)} choice picked={profile.editor === e} selected={profile.editor === e} onPress={() => onChange(setProfile(profile, { editor: e }))} />
            ))}
          </>
        );
      case "done":
        return (
          <View style={styles.welcome}>
            <Character avatar={avatar} scale={9} mode="happy" label={t("buddy.label")} />
            {title(t("ob.done.title"))}
            <MenuNote>{t("phone.setup.doneText")}</MenuNote>
          </View>
        );
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      {step !== "welcome" && step !== "done" && (
        <View style={[styles.progress, { borderBottomColor: c.line }]}>
          {STEPS.slice(1, -1).map((s, i) => (
            <View key={s} style={[styles.bar, { backgroundColor: i < index ? c.accent : c.line }]} />
          ))}
        </View>
      )}
      <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {body()}
      </ScrollView>
      <View style={styles.foot}>
        {step === "welcome" ? (
          <>
            <MenuButton onPress={() => go(1)}>{t("phone.welcome.start")}</MenuButton>
            <MenuRow label={t("phone.welcome.sync")} chevron onPress={onSync} />
          </>
        ) : step === "done" ? (
          <MenuButton onPress={onDone}>{t("phone.setup.finish")}</MenuButton>
        ) : (
          <>
            <MenuButton onPress={() => go(1)}>{t("ob.next")}</MenuButton>
            <View style={styles.row}>
              <Text accessibilityRole="button" onPress={() => go(-1)} style={[styles.link, { color: c.fg2, fontFamily: theme.font.menu }]}>
                ‹ {t("phone.back")}
              </Text>
              <Text accessibilityRole="button" onPress={() => go(1)} style={[styles.link, { color: c.fg2, fontFamily: theme.font.menu }]}>
                {t("ob.skip")} ›
              </Text>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: 16, gap: 4, flexGrow: 1 },
  welcome: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingHorizontal: 8 },
  hero: { fontSize: 40, letterSpacing: 2 },
  title: { fontSize: 26, marginBottom: 8, marginTop: 8 },
  sub: { fontSize: 13, letterSpacing: 1.2, marginTop: 20, marginBottom: 6 },
  input: { fontSize: 20, borderBottomWidth: 2, paddingVertical: 10, marginVertical: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, overflow: "hidden" },
  progress: { flexDirection: "row", gap: 4, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { flex: 1, height: 3 },
  foot: { paddingBottom: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 8 },
  link: { fontSize: 15, paddingVertical: 8 },
});
