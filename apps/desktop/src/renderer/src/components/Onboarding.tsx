import {
  decodeAvatar,
  EDITORS,
  encodeAvatar,
  KEEP_FILE_NAMES,
  LOCALE_NAMES,
  LOCALES,
  live,
  removeItem,
  renderPathTemplate,
  setProfile,
  teamMembers,
  upsertItem,
  type LocalePreference,
  type ProfileMember,
  type ShootyProfile,
  NAME_MAX,
} from "@shooty/core";
import { useState } from "react";
import type { AppSettings, AvatarOptions, SessionDefaults } from "../../../shared/types";
import { DEFAULT_AVATAR } from "../avatar";
import { useI18n } from "../i18n";
import { Button, IconButton, Reveal, Segmented, TextAction } from "../ui";
import { AvatarSettings } from "./AvatarSettings";
import { Buddy } from "./Buddy";
import { MyBrands } from "./MyBrands";
import { MyCameras, MyPlaces } from "./ProfileLists";
import { SyncDialog } from "./SyncDialog";

const STEPS = ["welcome", "you", "work", "cameras", "places", "editor", "done"] as const;
type Step = (typeof STEPS)[number];

/** What each editor likes: how folders and names start out (each session can still change them). */
export function editorDefaults(editor: ShootyProfile["editor"], team: boolean): Pick<SessionDefaults, "folderTemplate" | "fileNameTemplate"> {
  const perPerson = (layout: string) => (team ? `${layout}/{operator}` : layout);
  switch (editor) {
    case "lightroom":
    case "capture-one":
      return { folderTemplate: "{date}/{seq} - {place}", fileNameTemplate: "{date}_{place}_{nr:4}" };
    case "premiere":
    case "resolve":
      return { folderTemplate: perPerson("{seq} - {place}"), fileNameTemplate: KEEP_FILE_NAMES };
    default:
      return { folderTemplate: "{seq} - {place}", fileNameTemplate: KEEP_FILE_NAMES };
  }
}

/**
 * First start (or Settings › Run setup again): who you are, how you work, what you shoot,
 * your places, your editor. The same steps as on the phone, and either can go first: the
 * profile they fill is synced between them. Every step can be skipped; all of it is in Settings.
 */
export function Onboarding({ settings, onDone }: { settings: AppSettings; onDone(settings: AppSettings): void }) {
  const { t, preference, setPreference } = useI18n();
  const [step, setStep] = useState<Step>("welcome");
  const [profile, setProfileState] = useState<ShootyProfile>(settings.profile);
  const [avatar, setAvatar] = useState<AvatarOptions>(settings.avatar ?? DEFAULT_AVATAR);
  const [syncing, setSyncing] = useState(false);
  const [newMember, setNewMember] = useState("");

  // Kept as it's filled, so a sync half-way shows the other device what's there.
  const save = (next: ShootyProfile, nextAvatar = avatar) => {
    setProfileState(next);
    void window.shooty.setSettings({ profile: next, avatar: nextAvatar });
  };
  const index = STEPS.indexOf(step);
  const go = (delta: number) => setStep(STEPS[Math.min(STEPS.length - 1, Math.max(0, index + delta))]!);

  const addMember = () => {
    const name = newMember.trim();
    if (!name) return;
    save({ ...profile, team: upsertItem<ProfileMember>(profile.team, { id: crypto.randomUUID(), name }) });
    setNewMember("");
  };

  const finish = async () => {
    // A member whose name was emptied and never filled again isn't a member.
    const blank = live(profile.team).filter((m) => !m.name.trim());
    const cleanTeam = blank.reduce((list, m) => removeItem(list, m.id), profile.team);
    const done = setProfile({ ...profile, team: cleanTeam }, { setupDone: true });
    const team = profile.work === "team";
    const defaults = { ...settings.defaults, ...(profile.editor ? editorDefaults(profile.editor, team) : {}) };
    // Where you edit: Resolve and Lightroom Classic get Shooty's add-on (where they're found),
    // Premiere gets the XML on the last screen.
    const editor = profile.editor;
    if (editor === "resolve" || editor === "lightroom") {
      const status = await window.shooty.editorStatus().catch(() => null);
      if (status?.[editor].available && status[editor].enabled) await window.shooty.installEditor(editor).catch(() => undefined);
    }
    onDone(await window.shooty.setSettings({ profile: done, avatar, onboarded: true, defaults, ...(editor === "premiere" ? { premiereXml: true } : {}) }));
  };

  const members = live(profile.team);
  const named = teamMembers(profile);
  const places = live(profile.places);
  const cameras = live(profile.cameras);
  const sample = { date: "2026-06-14", seq: 3, place: "Biserica", operator: "Ana", camera: "R7", event: "Nunta" };

  const body = () => {
    switch (step) {
      case "welcome":
        return (
          <div className="ob-welcome">
            <Buddy avatar={avatar} scale={10} label={t("buddy.label")} greet />
            <div>
              <Reveal as="h1" className="display" text={t("ob.welcome.title")} />
              <p className="lede">{t("ob.welcome.text")}</p>
              <div className="ob-actions">
                <Button variant="primary" onClick={() => go(1)}>
                  {t("ob.start")}
                  <span className="arrow" aria-hidden="true">
                    →
                  </span>
                </Button>
                <TextAction onClick={() => setSyncing(true)}>{t("ob.haveOther")} ›</TextAction>
              </div>
            </div>
          </div>
        );
      case "you":
        return (
          <>
            <h2 className="display">{t("ob.you.title")}</h2>
            <label className="field ob-field">
              <span className="field-head">{t("ob.you.name")}</span>
              <input maxLength={NAME_MAX}
                className="text-input"
                value={profile.name ?? ""}
                autoComplete="off"
                spellCheck={false}
                placeholder={t("ob.you.namePlaceholder")}
                onChange={(e) => save(setProfile(profile, { name: e.target.value }))}
              />
            </label>
            <div className="srow ob-field">
              <span>{t("settings.language")}</span>
              <Segmented<LocalePreference>
                label={t("settings.language")}
                value={preference}
                onChange={(l) => {
                  setPreference(l);
                  save(setProfile(profile, { locale: l }));
                }}
                options={[{ value: "system", label: t("settings.language.auto") }, ...LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))]}
              />
            </div>
            <AvatarSettings
              avatar={avatar}
              onChange={(a) => {
                setAvatar(a);
                save(setProfile(profile, { avatar: encodeAvatar(a) }), a);
              }}
            />
          </>
        );
      case "work":
        return (
          <>
            <h2 className="display">{t("ob.work.title")}</h2>
            <div className="ob-choices" role="radiogroup" aria-label={t("ob.work.title")}>
              {(["alone", "team"] as const).map((w) => (
                <button key={w} type="button" role="radio" aria-checked={profile.work === w} className={`ob-choice ${profile.work === w ? "on" : ""}`} onClick={() => save(setProfile(profile, { work: w }))}>
                  <span className="display">{t(`ob.work.${w}`)}</span>
                  <span className="meta">{t(`ob.work.${w}.hint`)}</span>
                </button>
              ))}
            </div>
            {profile.work === "team" && (
              <div className="ob-list">
                <h3 className="label">{t("ob.work.members")}</h3>
                {members.map((m) => (
                  <div key={m.id} className="ob-row">
                    <input maxLength={NAME_MAX}
                      className="text-input"
                      value={m.name}
                      aria-label={t("ob.work.memberName")}
                      onChange={(e) => save({ ...profile, team: upsertItem<ProfileMember>(profile.team, { id: m.id, name: e.target.value }) })}
                      onBlur={() => {
                        if (!m.name.trim()) save({ ...profile, team: removeItem(profile.team, m.id) });
                      }}
                    />
                    <IconButton icon="x" size={13} label={t("desktop.operator.remove")} onClick={() => save({ ...profile, team: removeItem(profile.team, m.id) })} />
                  </div>
                ))}
                <div className="ob-row">
                  <input
                    maxLength={NAME_MAX}
                    className="text-input"
                    value={newMember}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t("ob.work.memberName")}
                    aria-label={t("ob.work.memberName")}
                    onChange={(e) => setNewMember(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") addMember();
                    }}
                  />
                </div>
                <TextAction disabled={!newMember.trim()} onClick={addMember}>
                  + {t("ob.work.addMember")}
                </TextAction>
              </div>
            )}
          </>
        );
      case "cameras":
        return (
          <>
            <h2 className="display">{t("ob.cameras.title")}</h2>
            <p className="lede">{t("ob.cameras.text")}</p>
            <MyBrands profile={profile} onChange={save} />
            <h3 className="label ob-sub">{t("ob.cameras.mine")}</h3>
            <MyCameras profile={profile} onChange={(next) => save(next)} />
          </>
        );
      case "places":
        return (
          <>
            <h2 className="display">{t("ob.places.title")}</h2>
            <p className="lede">{t("ob.places.text")}</p>
            <MyPlaces profile={profile} onChange={(next) => save(next)} />
          </>
        );
      case "editor":
        return (
          <>
            <h2 className="display">{t("ob.editor.title")}</h2>
            <p className="lede">{t("ob.editor.text")}</p>
            <div className="ob-choices wide" role="radiogroup" aria-label={t("ob.editor.title")}>
              {EDITORS.map((e) => {
                const d = editorDefaults(e, profile.work === "team");
                return (
                  <button key={e} type="button" role="radio" aria-checked={profile.editor === e} className={`ob-choice ${profile.editor === e ? "on" : ""}`} onClick={() => save(setProfile(profile, { editor: e }))}>
                    <span className="display">{t(`editor.${e}`)}</span>
                    <span className="meta num">
                      {renderPathTemplate(d.folderTemplate, sample).join(" / ")} / {d.fileNameTemplate === KEEP_FILE_NAMES ? "C88A3560.CR3" : "2026-06-14_Biserica_0007.CR3"}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        );
      case "done":
        return (
          <div className="ob-welcome">
            <Buddy avatar={avatar} scale={10} label={t("buddy.label")} mode="happy" />
            <div>
              <Reveal as="h1" className="display" text={t("ob.done.title")} />
              <p className="lede">{t("ob.done.text")}</p>
              <ul className="ob-summary meta">
                {profile.name && <li>{profile.name}</li>}
                {profile.work && <li>{t(`ob.work.${profile.work}`)}{named.length ? ` · ${named.map((m) => m.name).join(", ")}` : ""}</li>}
                {cameras.length > 0 && <li>{cameras.map((c) => c.nickname || c.label).join(", ")}</li>}
                {places.length > 0 && <li>{t("ob.done.places", { count: places.length })}</li>}
                {profile.editor && <li>{t(`editor.${profile.editor}`)}</li>}
              </ul>
              <div className="ob-actions">
                <Button variant="primary" onClick={() => void finish()}>
                  {t("ob.finish")}
                  <span className="arrow" aria-hidden="true">
                    →
                  </span>
                </Button>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="onboarding">
      <div className="ob-scroll">
        <div className="ob-body" key={step}>
          {body()}
        </div>
      </div>
      <footer className="ob-foot">
        <div className="ob-dots" aria-label={t("ob.progress", { n: index + 1, total: STEPS.length })}>
          {STEPS.map((s, i) => (
            <i key={s} className={i <= index ? "on" : ""} />
          ))}
        </div>
        <TextAction className="ob-sync" onClick={() => setSyncing(true)}>
          {t("ob.sync")} ›
        </TextAction>
        <div className="ob-nav">
          {index > 0 && <TextAction onClick={() => go(-1)}>‹ {t("desktop.back")}</TextAction>}
          {step !== "done" && step !== "welcome" && <TextAction onClick={() => go(1)}>{t("ob.skip")}</TextAction>}
          {step !== "done" && step !== "welcome" && (
            <Button variant="primary" onClick={() => go(1)}>
              {t("ob.next")}
              <span className="arrow" aria-hidden="true">
                →
              </span>
            </Button>
          )}
          {step === "welcome" && <TextAction onClick={() => void finish()}>{t("ob.skipAll")}</TextAction>}
        </div>
      </footer>
      {syncing && (
        <SyncDialog
          profile={profile}
          onClose={() => setSyncing(false)}
          onMerged={(next) => {
            setProfileState(next.profile);
            setAvatar(next.avatar);
            const code = next.profile.avatar && decodeAvatar(next.profile.avatar);
            if (code) setAvatar(code);
          }}
        />
      )}
    </div>
  );
}
