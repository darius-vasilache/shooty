import { CAMERA_BRANDS, formatPosition, INTL_TAG, live, removeItem, setProfile, upsertItem, type EventPreset, type ProfilePlace, type ShootyProfile } from "@shooty/core";
import { useState } from "react";
import { Alert } from "react-native";
import { Menu, MenuNote } from "../brand/Menu";
import { THEMES } from "../brand/themes";
import type { Item } from "../brand/types";
import { characterItems } from "../CharacterEditor";
import { useI18n } from "../i18n";
import { liveStatus } from "../live";
import { PlaceCapture } from "../PlaceCapture";
import { RenameSheet } from "../RenameSheet";
import { ContextMenu, type ContextAction } from "../brand/ContextMenu";
import { explain } from "../presets";
import type { MotionPreference } from "../motion";
import type { PhoneState } from "../store";

/**
 * The app's menu, built like the main camera's: Shoot (pick the event, Start), Places, Cameras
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
  presets,
  onEditPreset,
  recording,
  onBackToSession,
  onRenameReport,
  onDeleteReport,
  motion,
  onMotion,
}: {
  profile: ShootyProfile;
  reports: PhoneState["reports"];
  onChange(p: ShootyProfile): void;
  onStart(preset: EventPreset): void;
  onShare(file: string): void;
  onSync(): void;
  onSetup(): void;
  /** Shooty's event types and this phone's own. */
  presets: EventPreset[];
  /** Opens an event type to read and change it; null makes a new one. */
  onEditPreset(p: EventPreset | null): void;
  /** A session is recording: Start becomes "Back to recording". */
  recording?: boolean;
  onBackToSession?(): void;
  onRenameReport(file: string, name: string): void;
  onDeleteReport(file: string): void;
  /** You › Animations (this phone only, like the computer's own setting). */
  motion: MotionPreference;
  onMotion(m: MotionPreference): void;
}) {
  const { t, locale } = useI18n();
  const [picked, setPicked] = useState(presets[0]!.id);
  const [capturing, setCapturing] = useState(false);
  const [renaming, setRenaming] = useState<{ file: string; name: string } | null>(null);
  const [menu, setMenu] = useState<{ y: number; title: string; actions: ContextAction[] } | null>(null);
  const chosen = presets.find((p) => p.id === picked) ?? presets[0]!;
  const fmt = new Intl.DateTimeFormat(INTL_TAG[locale], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const brands = profile.brands ?? [];
  const main = brands[0];
  const places = live(profile.places);
  const cameras = live(profile.cameras);
  const note = (key: string, text: string): Item => ({ kind: "node", key, rows: 2, node: <MenuNote>{text}</MenuNote> });

  return (
    <>
    <ContextMenu at={menu?.y ?? null} title={menu?.title} actions={menu?.actions ?? []} onClose={() => setMenu(null)} />
    <RenameSheet
      value={renaming?.name ?? null}
      title={t("phone.report.rename")}
      onClose={() => setRenaming(null)}
      onSave={(name) => {
        if (renaming && name.trim()) onRenameReport(renaming.file, name.trim());
        setRenaming(null);
      }}
    />
    <PlaceCapture
      open={capturing}
      onClose={() => setCapturing(false)}
      onSave={(pl) => onChange({ ...profile, places: upsertItem<ProfilePlace>(profile.places, { id: `p-${Date.now().toString(36)}`, ...pl }) })}
    />
    <Menu
      initial="shoot"
      pages={[
        {
          key: "shoot",
          title: t("phone.page.shoot"),
          icon: "shoot",
          items: [
            // Each type says what it does (its places, how big a place is, when a stop counts…).
            ...presets.map<Item>((p) => ({ kind: "row", key: p.id, label: p.name, help: explain(p, t).slice(0, 3).join(" · "), selected: picked === p.id, choice: true, onPress: () => setPicked(p.id) })),
            { kind: "row", key: "edit", label: t("phone.preset.edit", { name: chosen.name }), help: explain(chosen, t).join(" · "), onPress: () => onEditPreset(chosen) },
            { kind: "row", key: "new", label: t("eventTypes.new"), help: t("phone.preset.newHint"), onPress: () => onEditPreset(null) },
          ],
          action: recording && onBackToSession ? { label: t("phone.session.back"), onPress: onBackToSession } : { label: t("phone.home.start"), onPress: () => onStart(chosen) },
        },
        {
          key: "places",
          title: t("phone.page.places"),
          icon: "places",
          items: [
            ...places.map<Item>((p) => ({
              kind: "row",
              key: p.id,
              label: p.name,
              value: p.lat !== undefined ? `${p.radiusMeters} m` : "--",
              help: `${p.lat !== undefined && p.lon !== undefined ? formatPosition({ lat: p.lat, lon: p.lon }, INTL_TAG[locale]) : t("ob.places.noPosition")} · ${t("phone.places.removeHint")}`,
              onPress: () =>
                Alert.alert(p.name, t("phone.places.removeAsk"), [
                  { text: t("phone.session.keepGoing"), style: "cancel" },
                  { text: t("common.remove"), style: "destructive", onPress: () => onChange({ ...profile, places: removeItem(profile.places, p.id) }) },
                ]),
            })),
            { kind: "row", key: "here", label: t("phone.places.here"), help: t("ob.places.text"), onPress: () => setCapturing(true) },
          ],
        },
        {
          key: "sync",
          title: t("phone.page.sync"),
          icon: "sync",
          items: [{ kind: "row", key: "sync", label: t("phone.home.sync"), value: "QR", help: t("phone.sync.why"), onPress: onSync }],
          open: onSync,
        },
        {
          key: "reports",
          title: t("phone.page.reports"),
          icon: "reports",
          items: reports.length
            ? [...reports].reverse().map<Item>((r) => ({
                kind: "row",
                key: r.file,
                label: r.name,
                help: `${fmt.format(r.at)} · ${t("phone.report.places", { count: r.places })} · ${t("phone.report.holdHint")}`,
                onLongPress: (y: number) =>
                  setMenu({
                    y,
                    title: r.name,
                    actions: [
                      { label: t("phone.report.sendShort"), icon: "share", onPress: () => onShare(r.file) },
                      { label: t("phone.report.rename"), icon: "reports", onPress: () => setRenaming({ file: r.file, name: r.name }) },
                      {
                        label: t("eventTypes.delete"),
                        icon: "trash",
                        danger: true,
                        onPress: () =>
                          Alert.alert(r.name, t("phone.report.deleteAsk"), [
                            { text: t("phone.capture.cancel"), style: "cancel" },
                            { text: t("eventTypes.delete"), style: "destructive", onPress: () => onDeleteReport(r.file) },
                          ]),
                      },
                    ],
                  }),
                trailing: { label: t("phone.report.sendShort"), icon: "share", onPress: () => onShare(r.file) },
              }))
            : [note("empty", t("phone.home.noReports"))],
        },
        {
          key: "you",
          title: t("phone.page.you"),
          icon: "you",
          items: [
            { kind: "row", key: "name", label: t("ob.you.name"), value: profile.name || "--" },
            {
              kind: "row",
              key: "language",
              label: t("settings.language"),
              value: t(profile.locale === "ro" ? "common.language.ro" : profile.locale === "en" ? "common.language.en" : "common.language.auto"),
              onPress: () => onChange(setProfile(profile, { locale: profile.locale === "ro" ? "en" : profile.locale === "en" ? "system" : "ro" })),
            },
            { kind: "row", key: "setup", label: t("phone.setup.again"), onPress: onSetup },
            // Cameras live here, with the rest of your settings: the main one sets the look.
            { kind: "section", key: "cams", title: t("phone.page.cameras") },
            ...CAMERA_BRANDS.filter((b) => b !== "other").map<Item>((b) => ({
              kind: "row",
              key: b,
              label: t(`brand.${b}`),
              // Icons, not words: a word gets cut in the narrower looks.
              value: b === main ? "◎" : brands.includes(b) ? "✓" : undefined,
              help: b in THEMES ? t("phone.cameras.mainHint") : t("phone.cameras.noOwnLook"),
              selected: b === main,
              choice: true,
              onPress: () => onChange(setProfile(profile, { brands: [b, ...brands.filter((x) => x !== b)] })),
            })),
            ...cameras.map<Item>((c) => ({ kind: "row", key: c.id, label: c.nickname || c.label, value: c.owner, help: c.label })),
            (() => {
              const live = liveStatus();
              return {
                kind: "row" as const,
                key: "live",
                label: t("phone.live.title"),
                value: !live.available ? "--" : live.problem ? "!" : t("common.on"),
                help: !live.available ? t("phone.live.unavailable") : live.problem ? t("phone.live.problem", { message: live.problem }) : t("phone.live.ok"),
              };
            })(),
            // Same choice as the computer's Settings › Animations; the phone's Reduce Motion counts too.
            { kind: "section", key: "motion-section", title: t("settings.motion") },
            ...(["full", "reduced"] as const).map<Item>((m) => ({
              kind: "row",
              key: `motion-${m}`,
              label: t(m === "full" ? "settings.motion.full" : "settings.motion.reduced"),
              help: t(m === "full" ? "phone.motion.fullHint" : "phone.motion.reducedHint"),
              selected: motion === m,
              choice: true,
              onPress: () => onMotion(m),
            })),
            { kind: "section", key: "character-section", title: t("avatar.title") },
            ...characterItems(profile, onChange, t),
          ],
        },
      ]}
    />
    </>
  );
}
