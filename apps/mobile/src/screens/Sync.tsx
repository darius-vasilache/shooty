import { decodeProfile, encodeProfile, mergeProfiles, type ShootyProfile } from "@shooty/core";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { MenuButton, MenuNote, MenuRow } from "../brand/Menu";
import { cased, useBrand } from "../brand/Theme";
import { useI18n } from "../i18n";
import { QrCode } from "../QrCode";

/**
 * "Sync with the other device", as on the computer: show this phone's profile as a QR for the
 * computer's webcam, or scan the computer's. No account, no internet: the code is the whole
 * profile, combined field by field (core/profile.ts).
 */
export function Sync({ profile, onMerged, onClose }: { profile: ShootyProfile; onMerged(p: ShootyProfile): void; onClose(): void }) {
  const { t } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<"show" | "scan">("scan");
  const [permission, requestPermission] = useCameraPermissions();
  const [note, setNote] = useState<"" | "merged" | "bad">("");
  const done = useRef(false);
  // Scanning: ask for the camera straight away, so the picture is there without a button.
  useEffect(() => {
    if (tab === "scan" && permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [tab, permission, requestPermission]);

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <View style={styles.pad}>
        <Text style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, t("phone.sync.title"))}</Text>
      </View>
      <MenuRow icon="cameras" label={t("phone.sync.scan")} selected={tab === "scan"} onPress={() => setTab("scan")} />
      <MenuRow icon="qr" label={t("phone.sync.show")} selected={tab === "show"} onPress={() => setTab("show")} />
      <View style={[styles.pad, styles.area]}>
        {tab === "show" ? (
          <>
            <View style={styles.code}>
              <QrCode text={encodeProfile(profile)} size={Math.min(width - 32, 340)} />
            </View>
            <MenuNote>{t("phone.sync.showText")}</MenuNote>
          </>
        ) : (
          <>
            {permission?.granted ? (
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={({ data }) => {
                  if (done.current) return;
                  const other = decodeProfile(data);
                  if (!other) return setNote("bad");
                  done.current = true;
                  onMerged(mergeProfiles(profile, other));
                  setNote("merged");
                }}
              />
            ) : (
              <View style={[styles.camera, styles.cameraOff, { backgroundColor: c.panel }]}>
                <MenuNote>{t("phone.sync.noCamera")}</MenuNote>
                <MenuButton icon="cameras" onPress={() => void requestPermission()}>
                  {t("phone.sync.allow")}
                </MenuButton>
              </View>
            )}
            <MenuNote>{t("phone.sync.scanText")}</MenuNote>
          </>
        )}
        {note ? <Text style={[styles.note, { color: note === "merged" ? c.accent : c.rec, fontFamily: theme.font.menuBold }]}>{t(note === "merged" ? "phone.sync.merged" : "phone.sync.notProfile")}</Text> : null}
      </View>
      <View style={styles.foot}>
        <MenuRow label={t("phone.close")} chevron onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 16 },
  pad: { paddingHorizontal: 16 },
  title: { fontSize: 24, marginBottom: 8 },
  area: { gap: 8, paddingTop: 12 },
  code: { alignItems: "center" },
  camera: { width: "100%", aspectRatio: 1 },
  cameraOff: { alignItems: "stretch", justifyContent: "center", padding: 8 },
  note: { fontSize: 16 },
  foot: { marginTop: "auto", paddingBottom: 8 },
});
