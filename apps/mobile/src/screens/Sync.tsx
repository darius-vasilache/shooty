import { decodeAvatar, DEFAULT_AVATAR, decodeProfile, encodeProfile, live, mergeProfiles, type ShootyProfile } from "@shooty/core";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { MenuButton, MenuNote, MenuRow } from "../brand/Menu";
import { Sheet, SheetActions, SheetButton } from "../brand/Sheet";
import { cased, useBrand } from "../brand/Theme";
import { Character } from "../Character";
import { useI18n } from "../i18n";
import { QrCode } from "../QrCode";

/**
 * "Sync with the other device", as on the computer: show this phone's profile as a QR for the
 * computer's webcam, or scan the computer's. When a code is found the picture dims for a moment
 * (it read something), then a sheet shows whose profile it is and asks what to do: combine it
 * with this phone's, use it instead, or cancel and keep scanning.
 */
export function Sync({ profile, onMerged, onClose }: { profile: ShootyProfile; onMerged(p: ShootyProfile): void; onClose(): void }) {
  const { t } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<"show" | "scan">("scan");
  const [permission, requestPermission] = useCameraPermissions();
  const [reading, setReading] = useState(false);
  const [found, setFound] = useState<ShootyProfile | null>(null);
  const [note, setNote] = useState<"" | "merged" | "replaced" | "bad">("");
  const busy = useRef(false);

  // Scanning: ask for the camera straight away, so the picture is there without a button.
  useEffect(() => {
    if (tab === "scan" && permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [tab, permission, requestPermission]);

  const onCode = (data: string) => {
    if (busy.current || found) return;
    const other = decodeProfile(data);
    if (!other) {
      setNote("bad");
      return;
    }
    busy.current = true;
    setNote("");
    setReading(true);
    // A short beat with the picture dimmed and a spinner: it found something.
    setTimeout(() => {
      setReading(false);
      setFound(other);
    }, 600);
  };
  const done = (kind: "merged" | "replaced", next: ShootyProfile) => {
    onMerged(next);
    setFound(null);
    setNote(kind);
    busy.current = false;
  };

  const avatar = (found?.avatar && decodeAvatar(found.avatar)) || DEFAULT_AVATAR;
  const counts = found
    ? [
        t("phone.sync.foundTeam", { count: live(found.team).length }),
        t("phone.report.places", { count: live(found.places).length }),
        t("phone.sync.foundCameras", { count: live(found.cameras).length }),
      ].join(" · ")
    : "";

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <View style={styles.pad}>
        <Text style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, t("phone.sync.title"))}</Text>
      </View>
      <MenuRow icon="cameras" label={t("phone.sync.scan")} choice picked={tab === "scan"} selected={tab === "scan"} onPress={() => setTab("scan")} />
      <MenuRow icon="qr" label={t("phone.sync.show")} choice picked={tab === "show"} selected={tab === "show"} onPress={() => setTab("show")} />
      <View style={[styles.pad, styles.area]}>
        {tab === "show" ? (
          <>
            <View style={styles.code}>
              <QrCode text={encodeProfile(profile)} size={Math.min(width - 32, 340)} level="L" fallback={<MenuNote>{t("sync.tooBig")}</MenuNote>} />
            </View>
            <MenuNote>{t("phone.sync.showText")}</MenuNote>
          </>
        ) : (
          <>
            {permission?.granted ? (
              <View style={[styles.camera, { borderRadius: theme.radius }]}>
                <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => onCode(data)} />
                {reading && (
                  <View style={styles.reading}>
                    <ActivityIndicator size="large" color="#fff" />
                  </View>
                )}
              </View>
            ) : (
              <View style={[styles.camera, styles.cameraOff, { backgroundColor: c.panel, borderRadius: theme.radius }]}>
                <MenuNote>{t("phone.sync.noCamera")}</MenuNote>
                <MenuButton icon="cameras" onPress={() => void requestPermission()}>
                  {t("phone.sync.allow")}
                </MenuButton>
              </View>
            )}
            <MenuNote>{t("phone.sync.scanText")}</MenuNote>
          </>
        )}
        {note ? (
          <Text style={[styles.note, { color: note === "bad" ? c.rec : c.accent, fontFamily: theme.font.menuBold }]}>
            {t(note === "bad" ? "phone.sync.notProfile" : note === "replaced" ? "phone.sync.replaced" : "phone.sync.merged")}
          </Text>
        ) : null}
      </View>
      <View style={styles.foot}>
        <SheetButton onPress={onClose} label={t("phone.close")} />
      </View>

      {/* What was found, and what to do with it. */}
      <Sheet open={!!found} onClose={() => ((busy.current = false), setFound(null))} title={t("phone.sync.found")}>
        <View style={styles.who}>
          <Character avatar={avatar} scale={4} label={t("buddy.label")} />
          <View style={styles.flex}>
            <Text style={[styles.name, { color: c.fg, fontFamily: theme.font.display }]}>{found?.name || t("phone.home.greetingAnon")}</Text>
            <Text style={[styles.counts, { color: c.fg2, fontFamily: theme.font.menu }]}>{counts}</Text>
          </View>
        </View>
        <MenuNote>{t("phone.sync.useThisHint")}</MenuNote>
        <SheetActions>
          <SheetButton primary onPress={() => found && done("merged", mergeProfiles(profile, found))} label={t("phone.sync.combine")} />
          <SheetButton onPress={() => found && done("replaced", found)} label={t("phone.sync.useThis")} />
          <SheetButton onPress={() => ((busy.current = false), setFound(null))} label={t("phone.capture.cancel")} />
        </SheetActions>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, paddingTop: 16 },
  pad: { paddingHorizontal: 16 },
  title: { fontSize: 24, marginBottom: 8 },
  area: { gap: 8, paddingTop: 12 },
  code: { alignItems: "center" },
  camera: { width: "100%", aspectRatio: 1, overflow: "hidden", backgroundColor: "#111" },
  cameraOff: { alignItems: "stretch", justifyContent: "center", padding: 8 },
  reading: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  note: { fontSize: 16 },
  foot: { marginTop: "auto", paddingHorizontal: 16, paddingBottom: 12 },
  close: { height: 52, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { borderTopWidth: 3, paddingTop: 18, paddingBottom: 34, gap: 8 },
  sheetTitle: { fontSize: 13, letterSpacing: 1.5, paddingHorizontal: 20 },
  who: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 20, paddingVertical: 8 },
  name: { fontSize: 22 },
  counts: { fontSize: 14, marginTop: 4 },
  cancel: { alignItems: "center", paddingVertical: 8 },
});
