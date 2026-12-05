import { ACCESSORIES, CAMERAS, decodeAvatar, DEFAULT_AVATAR, encodeAvatar, HAIR_COLORS, HAIR_STYLES, PANTS, randomAvatar, setProfile, SKINS, TOPS, type AvatarCode, type ShootyProfile } from "@shooty/core";
import { View } from "react-native";
import { MenuRow } from "./brand/Menu";
import { Character } from "./Character";
import { useI18n } from "./i18n";

/**
 * The character, edited the way a camera menu changes a setting: each row shows its value, a
 * tap moves to the next one. The same options and code as on the computer.
 */
export function CharacterEditor({ profile, onChange, scale = 7 }: { profile: ShootyProfile; onChange(p: ShootyProfile): void; scale?: number }) {
  const { t } = useI18n();
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;
  const set = (patch: Partial<AvatarCode>) => onChange(setProfile(profile, { avatar: encodeAvatar({ ...avatar, ...patch }) }));
  const next = <T,>(list: readonly T[], value: T) => list[(list.indexOf(value) + 1) % list.length]!;
  const step = (n: number, size: number) => (n + 1) % size;
  const of = (n: number, size: number) => `${n + 1} / ${size}`;

  return (
    <View>
      <View style={{ alignItems: "center", paddingVertical: 16 }}>
        <Character avatar={avatar} scale={scale} label={t("buddy.label")} />
      </View>
      <MenuRow label={t("avatar.skin")} value={of(avatar.skin, SKINS.length)} onPress={() => set({ skin: step(avatar.skin, SKINS.length) })} />
      <MenuRow label={t("avatar.hair")} value={t(`avatar.hair.${avatar.hair}`)} onPress={() => set({ hair: next(HAIR_STYLES, avatar.hair) })} />
      <MenuRow label={t("avatar.hairColor")} value={of(avatar.hairColor, HAIR_COLORS.length)} onPress={() => set({ hairColor: step(avatar.hairColor, HAIR_COLORS.length) })} />
      <MenuRow label={t("avatar.top")} value={of(avatar.top, TOPS.length)} onPress={() => set({ top: step(avatar.top, TOPS.length) })} />
      <MenuRow label={t("avatar.pants")} value={of(avatar.pants, PANTS.length)} onPress={() => set({ pants: step(avatar.pants, PANTS.length) })} />
      <MenuRow label={t("avatar.camera")} value={t(`avatar.camera.${avatar.camera}`)} onPress={() => set({ camera: next(CAMERAS, avatar.camera) })} />
      <MenuRow label={t("avatar.extra")} value={t(`avatar.extra.${avatar.accessory}`)} onPress={() => set({ accessory: next(ACCESSORIES, avatar.accessory) })} />
      <MenuRow label={t("avatar.random")} value={encodeAvatar(avatar)} onPress={() => onChange(setProfile(profile, { avatar: encodeAvatar(randomAvatar()) }))} />
    </View>
  );
}
