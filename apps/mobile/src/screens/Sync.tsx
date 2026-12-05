import { decodeProfile, encodeProfile, mergeProfiles, type ShootyProfile } from "@shooty/core";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useI18n } from "../i18n";
import { QrCode } from "../QrCode";
import { color, space, type } from "../theme";
import { Action } from "../ui";

/**
 * "Sync with the other device", the same as on the computer: show this phone's profile as a QR
 * for the computer's webcam, or scan the computer's. No account, no internet: the code is the
 * whole profile, and the two are combined field by field (core/profile.ts).
 */
export function Sync({ profile, onMerged, onClose }: { profile: ShootyProfile; onMerged(p: ShootyProfile): void; onClose(): void }) {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<"show" | "scan">("scan");
  const [permission, requestPermission] = useCameraPermissions();
  const [note, setNote] = useState("");
  const done = useRef(false);

  return (
    <View style={styles.screen}>
      <Text style={type.title}>{t("phone.sync.title").toUpperCase()}</Text>
      <View style={styles.tabs}>
        <Action onPress={() => setTab("scan")}>{t("phone.sync.scan")}</Action>
        <Action onPress={() => setTab("show")}>{t("phone.sync.show")}</Action>
      </View>
      {tab === "show" ? (
        <>
          <View style={styles.code}>
            <QrCode text={encodeProfile(profile)} size={Math.min(width - space[5] * 2, 360)} />
          </View>
          <Text style={type.meta}>{t("phone.sync.showText")}</Text>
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
                if (!other) {
                  setNote(t("phone.sync.notProfile"));
                  return;
                }
                done.current = true;
                onMerged(mergeProfiles(profile, other));
                setNote(t("phone.sync.merged"));
              }}
            />
          ) : (
            <View style={[styles.camera, styles.cameraOff]}>
              <Text style={[type.meta, styles.center]}>{t("phone.sync.noCamera")}</Text>
              <Action onPress={() => void requestPermission()}>{t("phone.sync.scan")}</Action>
            </View>
          )}
          <Text style={type.meta}>{t("phone.sync.scanText")}</Text>
        </>
      )}
      {note ? <Text style={[type.body, note === t("phone.sync.merged") ? styles.good : styles.bad]}>{note}</Text> : null}
      <View style={styles.foot}>
        <Action onPress={onClose}>{t("phone.close")}</Action>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space[5], gap: space[4] },
  tabs: { gap: space[1] },
  code: { alignItems: "center" },
  camera: { width: "100%", aspectRatio: 1, backgroundColor: "#111" },
  cameraOff: { alignItems: "center", justifyContent: "center", gap: space[3], padding: space[5] },
  center: { textAlign: "center" },
  good: { color: "#46a758" },
  bad: { color: color.rec },
  foot: { marginTop: "auto" },
});
