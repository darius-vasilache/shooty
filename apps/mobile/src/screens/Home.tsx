import { builtInPresets, CAMERA_BRANDS, live, removeItem, setProfile, upsertItem, type EventPreset, type ProfilePlace, type ShootyProfile } from "@shooty/core";
import { useState } from "react";
import { TextInput } from "react-native";
import { Menu, MenuButton, MenuNote, MenuRow } from "../brand/Menu";
import { useBrand } from "../brand/Theme";
import { THEMES } from "../brand/themes";
import { CharacterEditor } from "../CharacterEditor";
import { useI18n } from "../i18n";
import { here } from "../location";
import type { PhoneState } from "../store";

/**
 * The app's menu, laid out like the main camera's: Shoot (pick the event, Start), Places, Cameras
 * (the main one sets the look), Sync, Reports, You.
 */
export function Home({
  profile,
  reports,
  onChange,
  onStart,
  onShare,
  onSync,
  onSetup,
}: {
  profile: ShootyProfile;
  reports: PhoneState["reports"];
  onChange(p: ShootyProfile): void;
  onStart(preset: EventPreset): void;
  onShare(file: string): void;
  onSync(): void;
  onSetup(): void;
}) {
  const { t, locale } = useI18n();
  const theme = useBrand();
  const presets = builtInPresets(locale);
  const [picked, setPicked] = useState(presets[0]!.id);
  const [placeName, setPlaceName] = useState("");
  const fmt = new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const brands = profile.brands ?? [];
  const main = brands[0];
  const places = live(profile.places);
  const cameras = live(profile.cameras);
  const start = () => onStart(presets.find((p) => p.id === picked)!);

  return (
    <Menu
      initial="shoot"
      pages={[
        {
          key: "shoot",
          title: t("phone.page.shoot"),
          icon: "shoot",
          content: (
            <>
              <MenuNote>{t("phone.home.pick")}</MenuNote>
              {presets.map((p) => (
                <MenuRow key={p.id} label={p.name} detail={p.description} selected={picked === p.id} onPress={() => setPicked(p.id)} />
              ))}
              <MenuButton icon="shoot" onPress={start}>
                {t("phone.home.start")}
              </MenuButton>
            </>
          ),
        },
        {
          key: "places",
          title: t("phone.page.places"),
          icon: "places",
          content: (
            <>
              <MenuNote>{t("ob.places.text")}</MenuNote>
              {places.map((p) => (
                <MenuRow key={p.id} label={p.name} detail={p.lat !== undefined ? `${p.lat.toFixed(4)}, ${p.lon!.toFixed(4)} · ${p.radiusMeters} m` : t("ob.places.noPosition")} value="×" onPress={() => onChange({ ...profile, places: removeItem(profile.places, p.id) })} />
              ))}
              <TextInput
                value={placeName}
                onChangeText={setPlaceName}
                placeholder={t("desktop.place.name")}
                placeholderTextColor={theme.color.fg3}
                style={{ color: theme.color.fg, fontFamily: theme.font.menu, fontSize: 18, borderBottomWidth: 2, borderBottomColor: theme.color.accent, paddingVertical: 10, marginTop: 12 }}
              />
              <MenuRow
                icon="pin"
                label={t("phone.places.here")}
                onPress={async () => {
                  if (!placeName.trim()) return;
                  const at = await here();
                  onChange({ ...profile, places: upsertItem<ProfilePlace>(profile.places, { id: `p-${Date.now().toString(36)}`, name: placeName.trim(), radiusMeters: 150, ...(at ? { lat: at.lat, lon: at.lon } : {}) }) });
                  setPlaceName("");
                }}
              />
            </>
          ),
        },
        {
          key: "cameras",
          title: t("phone.page.cameras"),
          icon: "cameras",
          content: (
            <>
              <MenuNote>{t("phone.cameras.mainHint")}</MenuNote>
              {CAMERA_BRANDS.filter((b) => b !== "other").map((b) => (
                <MenuRow
                  key={b}
                  label={t(`brand.${b}`)}
                  value={b === main ? t("phone.cameras.mainShort") : brands.includes(b) ? "✓" : b in THEMES ? t("phone.cameras.ownLook") : undefined}
                  selected={b === main}
                  onPress={() => onChange(setProfile(profile, { brands: [b, ...brands.filter((x) => x !== b)] }))}
                />
              ))}
              {cameras.length > 0 && <MenuNote>{t("ob.cameras.mine")}</MenuNote>}
              {cameras.map((c) => (
                <MenuRow key={c.id} label={c.nickname || c.label} detail={c.nickname ? c.label : undefined} value={c.owner} />
              ))}
            </>
          ),
        },
        {
          key: "sync",
          title: t("phone.page.sync"),
          icon: "sync",
          content: (
            <>
              <MenuNote>{t("phone.sync.why")}</MenuNote>
              <MenuRow icon="qr" label={t("phone.home.sync")} chevron onPress={onSync} />
            </>
          ),
        },
        {
          key: "reports",
          title: t("phone.page.reports"),
          icon: "reports",
          content: (
            <>
              {reports.length === 0 && <MenuNote>{t("phone.home.noReports")}</MenuNote>}
              {[...reports].reverse().map((r) => (
                <MenuRow key={r.file} label={r.name} detail={`${fmt.format(r.at)} · ${t("phone.report.places", { count: r.places })}`} value={t("phone.report.sendShort")} onPress={() => onShare(r.file)} />
              ))}
            </>
          ),
        },
        {
          key: "you",
          title: t("phone.page.you"),
          icon: "you",
          content: (
            <>
              <MenuRow label={t("ob.you.name")} value={profile.name || "—"} />
              <MenuRow
                label={t("settings.language")}
                value={profile.locale === "ro" ? "Română" : profile.locale === "en" ? "English" : t("settings.language.auto")}
                onPress={() => onChange(setProfile(profile, { locale: profile.locale === "ro" ? "en" : profile.locale === "en" ? "system" : "ro" }))}
              />
              <CharacterEditor profile={profile} onChange={onChange} scale={6} />
              <MenuRow label={t("phone.setup.again")} chevron onPress={onSetup} />
            </>
          ),
        },
      ]}
    />
  );
}
