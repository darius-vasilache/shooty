import { decodeAvatar, live, parseProfile, teamMembers, type ShootyProfile } from "@shooty/core";
import { useEffect, useRef, useState } from "react";
import type { AppSettings, LoadedReport } from "../../../shared/types";
import { DEFAULT_AVATAR } from "../avatar";
import { useI18n } from "../i18n";
import { Modal, TextAction } from "../ui";
import { Buddy } from "./Buddy";

export type ProfileHow = "combine" | "replace";

/**
 * A profile arrived from the other device: whose it is, and what to do with it. The same
 * choice the phone offers after a scan: combine it with ours, use it instead, or cancel.
 * Text actions stacked, so they don't move between languages; focus starts on "Combine".
 */
export function ProfileChoice({ profile, intro, cancelLabel, onChoose, onCancel }: { profile: ShootyProfile; intro?: string; cancelLabel?: string; onChoose(how: ProfileHow): void; onCancel(): void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  // Shown in place of something else inside an open dialog: the dialog's own focus has moved on.
  useEffect(() => box.current?.querySelector<HTMLButtonElement>("button")?.focus(), []);
  const avatar = (profile.avatar && decodeAvatar(profile.avatar)) || DEFAULT_AVATAR;
  const counts = [
    t("sync.foundTeam", { count: teamMembers(profile).length }),
    t("sync.foundPlaces", { count: live(profile.places).length }),
    t("sync.foundCameras", { count: live(profile.cameras).length }),
  ].join(" · ");
  return (
    <div className="profile-choice" ref={box}>
      {intro && <p>{intro}</p>}
      <div className="profile-choice-who">
        <Buddy avatar={avatar} scale={4} label={t("buddy.label")} />
        <div>
          <div className="display profile-choice-name">{profile.name?.trim() || t("desktop.operator.you")}</div>
          <p className="meta num">{counts}</p>
        </div>
      </div>
      <p className="meta">{t("sync.useThisHint")}</p>
      <div className="actions">
        <TextAction onClick={() => onChoose("combine")}>
          {t("sync.combine")} ›
        </TextAction>
        <TextAction onClick={() => onChoose("replace")}>{t("sync.useThis")} ›</TextAction>
      </div>
      <div className="modal-actions">
        <TextAction onClick={onCancel}>{cancelLabel ?? t("desktop.cancel")}</TextAction>
      </div>
    </div>
  );
}

/** Reports whose profile was already offered: asked once per report, not each time it's added. */
const OFFERED_KEY = "shooty.reportProfilesOffered";

function offered(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(OFFERED_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** The first newly added phone report that carries a profile not offered yet (and marks it offered). */
export function takeReportProfile(reports: readonly LoadedReport[]): { profile: ShootyProfile; fileName: string } | null {
  const seen = offered();
  for (const r of reports) {
    if (!r.report || seen.includes(r.report.sessionId)) continue;
    const profile = parseProfile(r.report.profile);
    if (!profile) continue;
    // Keep the list short: the newest few hundred reports are plenty.
    localStorage.setItem(OFFERED_KEY, JSON.stringify([...seen, r.report.sessionId].slice(-300)));
    return { profile, fileName: r.fileName };
  }
  return null;
}

/** "This report carries the phone's profile": the choice, in its own dialog. */
export function ReportProfileDialog({ offer, onClose, onMerged }: { offer: { profile: ShootyProfile; fileName: string }; onClose(): void; onMerged(settings: AppSettings): void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} labelledBy="report-profile-title" className="sync-modal">
      <div className="sync">
        <h2 id="report-profile-title" className="display">
          {t("sync.found")}
        </h2>
        <ProfileChoice
          profile={offer.profile}
          intro={t("sync.fromReport", { file: offer.fileName })}
          cancelLabel={t("sync.notNow")}
          onCancel={onClose}
          onChoose={async (how) => {
            if (busy) return;
            setBusy(true);
            try {
              onMerged(await window.shooty.mergeProfile(offer.profile, how));
            } finally {
              onClose();
            }
          }}
        />
      </div>
    </Modal>
  );
}
