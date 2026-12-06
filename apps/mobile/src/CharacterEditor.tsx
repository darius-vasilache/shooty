import { ACCESSORIES, CAMERAS, decodeAvatar, DEFAULT_AVATAR, encodeAvatar, HAIR_COLORS, HAIR_STYLES, PANTS, randomAvatar, setProfile, SKINS, TOPS, type AvatarCode, type MessageKey, type ShootyProfile, type TranslateParams } from "@shooty/core";
import { View } from "react-native";
import { MenuRow } from "./brand/Menu";
import type { Item } from "./brand/types";
import { Character } from "./Character";
import { useI18n } from "./i18n";

type T = (key: MessageKey, params?: TranslateParams) => string;

/**
 * The character as menu items: its picture, then one row per option, changed the way a camera
 * changes a setting (each tap moves to the next value). Same options and code as the computer.
 */
export function characterItems(profile: ShootyProfile, onChange: (p: ShootyProfile) => void, t: T, scale = 6): Item[] {
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;
  const set = (patch: Partial<AvatarCode>) => onChange(setProfile(profile, { avatar: encodeAvatar({ ...avatar, ...patch }) }));
  const next = <V,>(list: readonly V[], value: V) => list[(list.indexOf(value) + 1) % list.length]!;
  const step = (n: number, size: number) => (n + 1) % size;
  const of = (n: number, size: number) => `${n + 1}/${size}`;
  return [
    {
      kind: "node",
      key: "character",
      rows: 4,
      node: (
        <View style={{ alignItems: "center", paddingVertical: 10 }}>
          <Character avatar={avatar} scale={scale} label={t("buddy.label")} />
        </View>
      ),
    },
    { kind: "row", key: "skin", label: t("avatar.skin"), value: of(avatar.skin, SKINS.length), onPress: () => set({ skin: step(avatar.skin, SKINS.length) }) },
    { kind: "row", key: "hair", label: t("avatar.hair"), value: t(`avatar.hair.${avatar.hair}`), onPress: () => set({ hair: next(HAIR_STYLES, avatar.hair) }) },
    { kind: "row", key: "hairColor", label: t("avatar.hairColor"), value: of(avatar.hairColor, HAIR_COLORS.length), onPress: () => set({ hairColor: step(avatar.hairColor, HAIR_COLORS.length) }) },
    { kind: "row", key: "top", label: t("avatar.top"), value: of(avatar.top, TOPS.length), onPress: () => set({ top: step(avatar.top, TOPS.length) }) },
    { kind: "row", key: "pants", label: t("avatar.pants"), value: of(avatar.pants, PANTS.length), onPress: () => set({ pants: step(avatar.pants, PANTS.length) }) },
    { kind: "row", key: "camera", label: t("avatar.camera"), value: t(`avatar.camera.${avatar.camera}`), onPress: () => set({ camera: next(CAMERAS, avatar.camera) }) },
    { kind: "row", key: "extra", label: t("avatar.extra"), value: t(`avatar.extra.${avatar.accessory}`), onPress: () => set({ accessory: next(ACCESSORIES, avatar.accessory) }) },
    { kind: "row", key: "random", label: t("avatar.random"), value: encodeAvatar(avatar), onPress: () => onChange(setProfile(profile, { avatar: encodeAvatar(randomAvatar()) })) },
  ];
}

/** The same, outside a menu (the setup). */
export function CharacterEditor({ profile, onChange, scale = 7 }: { profile: ShootyProfile; onChange(p: ShootyProfile): void; scale?: number }) {
  const { t } = useI18n();
  return (
    <View>
      {characterItems(profile, onChange, t, scale).map((item) =>
        item.kind === "node" ? <View key={item.key}>{item.node}</View> : item.kind === "section" ? null : <MenuRow key={item.key} label={item.label} value={item.value} onPress={item.onPress} />,
      )}
    </View>
  );
}
