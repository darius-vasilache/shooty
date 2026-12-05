import { decodeProfile, encodeProfile, type ShootyProfile } from "@shooty/core";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import type { AppSettings } from "../../../shared/types";
import { useI18n } from "../i18n";
import { Modal, Segmented, TextAction } from "../ui";

/**
 * "Sync with the other device": no account, no server. This computer shows its profile as a
 * QR code for the phone to scan, or reads the phone's code with the webcam, or opens a file
 * (or a phone report) that carries it. Whatever arrives is combined with what's here.
 */
export function SyncDialog({ profile, onClose, onMerged }: { profile: ShootyProfile; onClose(): void; onMerged(settings: AppSettings): void }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"send" | "receive">("send");
  const [qr, setQr] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "scanning" | "done" | "error"; text?: string }>({ kind: "idle" });
  const [pasted, setPasted] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    void QRCode.toDataURL(encodeProfile(profile), { errorCorrectionLevel: "L", margin: 2, width: 360, color: { dark: "#000000", light: "#ffffff" } }).then(setQr);
  }, [profile]);

  const stopCamera = () => {
    for (const track of stream.current?.getTracks() ?? []) track.stop();
    stream.current = null;
  };
  useEffect(() => stopCamera, []);

  const receive = async (incoming: ShootyProfile | null) => {
    if (!incoming) {
      setStatus({ kind: "error", text: t("sync.notProfile") });
      return;
    }
    stopCamera();
    onMerged(await window.shooty.mergeProfile(incoming));
    setStatus({ kind: "done", text: t("sync.done") });
  };

  // The webcam, read a few times a second until a Shooty profile shows up.
  const scan = async () => {
    setStatus({ kind: "scanning" });
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: false });
    } catch {
      setStatus({ kind: "error", text: t("sync.noCamera") });
      return;
    }
    const v = video.current!;
    v.srcObject = stream.current;
    await v.play();
    const canvas = document.createElement("canvas");
    const tick = async () => {
      if (!stream.current) return;
      canvas.width = v.videoWidth;
      canvas.height = v.videoHeight;
      canvas.getContext("2d")!.drawImage(v, 0, 0);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (blob) {
        for (const text of await window.shooty.readQr(new Uint8Array(await blob.arrayBuffer()))) {
          const found = decodeProfile(text);
          if (found) return void receive(found);
        }
      }
      window.setTimeout(() => void tick(), 350);
    };
    void tick();
  };

  return (
    <Modal open onClose={() => (stopCamera(), onClose())} labelledBy="sync-title" className="sync-modal">
      <div className="sync">
        <h2 id="sync-title" className="display">
          {t("sync.title")}
        </h2>
        <Segmented
          label={t("sync.title")}
          value={mode}
          onChange={(m) => {
            stopCamera();
            setStatus({ kind: "idle" });
            setMode(m);
          }}
          options={[
            { value: "send", label: t("sync.send") },
            { value: "receive", label: t("sync.receive") },
          ]}
        />
        {mode === "send" ? (
          <div className="sync-send">
            {qr && <img className="sync-qr" src={qr} alt={t("sync.qrAlt")} width={300} height={300} />}
            <p>{t("sync.sendHint")}</p>
            <TextAction onClick={() => void window.shooty.exportProfile()}>{t("sync.saveFile")} ›</TextAction>
          </div>
        ) : (
          <div className="sync-receive">
            <video ref={video} className={`sync-video ${status.kind === "scanning" ? "on" : ""}`} muted playsInline />
            {status.kind !== "scanning" && <TextAction onClick={() => void scan()}>{t("sync.scan")} ›</TextAction>}
            {status.kind === "scanning" && <p className="meta">{t("sync.scanning")}</p>}
            <TextAction onClick={async () => void receive(await window.shooty.importProfile())}>{t("sync.openFile")} ›</TextAction>
            <label className="field">
              <span className="field-head">{t("sync.paste")}</span>
              <input
                className="text-input"
                value={pasted}
                spellCheck={false}
                autoComplete="off"
                placeholder="SHOOTYPROFILE1:…"
                onChange={(e) => setPasted(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && pasted.trim()) void receive(decodeProfile(pasted));
                }}
              />
            </label>
          </div>
        )}
        {status.text && (
          <p className={`meta ${status.kind === "error" ? "bad" : "good"}`} role="status">
            {status.text}
          </p>
        )}
        <div className="modal-actions">
          <TextAction onClick={() => (stopCamera(), onClose())}>{status.kind === "done" ? t("sync.close") : t("desktop.cancel")}</TextAction>
        </div>
      </div>
    </Modal>
  );
}
