import { useEffect, useState } from "react";
import type { AvatarOptions } from "../../../shared/types";
import { ACCESSORIES, CAMERAS, decodeAvatar, encodeAvatar, HAIR_COLORS, HAIR_STYLES, PANTS, randomAvatar, SKINS, TOPS } from "../avatar";
import { useI18n } from "../i18n";
import { Segmented, TextAction } from "../ui";
import { Buddy } from "./Buddy";

/** A row of colour choices. */
function Swatches({ label, colors, value, onChange }: { label: string; colors: readonly string[]; value: number; onChange(index: number): void }) {
  const { t } = useI18n();
  return (
    <div className="srow avatar-row">
      <span>{label}</span>
      <div className="swatches" role="radiogroup" aria-label={label}>
        {colors.map((color, i) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={t("avatar.colour", { n: i + 1 })}
            className={`swatch-button ${value === i ? "on" : ""}`}
            style={{ background: color }}
            onClick={() => onChange(i)}
          />
        ))}
      </div>
    </div>
  );
}

/** Settings › General › Your character: build the pixel photographer. */
export function AvatarSettings({ avatar, onChange }: { avatar: AvatarOptions | undefined; onChange(avatar: AvatarOptions): void }) {
  const { t } = useI18n();
  const [code, setCode] = useState(avatar ? encodeAvatar(avatar) : "");
  const [copied, setCopied] = useState(false);
  // The field follows the character when it's changed another way (swatches, surprise me).
  useEffect(() => {
    if (avatar && decodeAvatar(code) && encodeAvatar(avatar) !== code.trim()) setCode(encodeAvatar(avatar));
    else if (avatar && !code) setCode(encodeAvatar(avatar));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatar]);
  if (!avatar) return null;
  const set = (patch: Partial<AvatarOptions>) => onChange({ ...avatar, ...patch });
  return (
    <section className="avatar-settings">
      <h3 className="label">{t("avatar.title")}</h3>
      <div className="avatar-layout">
        <Buddy avatar={avatar} scale={5} label={t("buddy.label")} />
        <div className="avatar-controls">
          <Swatches label={t("avatar.skin")} colors={SKINS} value={avatar.skin} onChange={(skin) => set({ skin })} />
          <div className="srow avatar-row">
            <span>{t("avatar.hair")}</span>
            <Segmented label={t("avatar.hair")} value={avatar.hair} onChange={(hair) => set({ hair })} options={HAIR_STYLES.map((h) => ({ value: h, label: t(`avatar.hair.${h}`) }))} />
          </div>
          <Swatches label={t("avatar.hairColor")} colors={HAIR_COLORS} value={avatar.hairColor} onChange={(hairColor) => set({ hairColor })} />
          <Swatches label={t("avatar.top")} colors={TOPS} value={avatar.top} onChange={(top) => set({ top })} />
          <Swatches label={t("avatar.pants")} colors={PANTS} value={avatar.pants} onChange={(pants) => set({ pants })} />
          <div className="srow avatar-row">
            <span>{t("avatar.camera")}</span>
            <Segmented label={t("avatar.camera")} value={avatar.camera} onChange={(camera) => set({ camera })} options={CAMERAS.map((c) => ({ value: c, label: t(`avatar.camera.${c}`) }))} />
          </div>
          <div className="srow avatar-row">
            <span>{t("avatar.extra")}</span>
            <Segmented label={t("avatar.extra")} value={avatar.accessory} onChange={(accessory) => set({ accessory })} options={ACCESSORIES.map((a) => ({ value: a, label: t(`avatar.extra.${a}`) }))} />
          </div>
          <div className="avatar-foot">
            <TextAction onClick={() => onChange(randomAvatar())}>{t("avatar.random")} ›</TextAction>
          </div>
          {/* The character as a short code: copy it, or paste one (from a friend, or the phone). */}
          <div className="avatar-code">
            <span className="meta">{t("avatar.code")}</span>
            <input
              className="text-input num"
              value={code}
              spellCheck={false}
              autoComplete="off"
              aria-label={t("avatar.code")}
              aria-invalid={code.trim() !== "" && !decodeAvatar(code)}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => {
                setCode(e.target.value);
                const pasted = decodeAvatar(e.target.value);
                if (pasted) onChange(pasted);
              }}
            />
            <TextAction
              onClick={() => {
                void navigator.clipboard.writeText(encodeAvatar(avatar));
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? t("avatar.copied") : t("avatar.copy")}
            </TextAction>
          </div>
          <p className="meta settings-hint">{t("avatar.codeHint")}</p>
        </div>
      </div>
    </section>
  );
}
