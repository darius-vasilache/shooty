import { CAMERA_BRANDS, mainBrandOf, setBrands, type CameraBrand, type ShootyProfile } from "@shooty/core";
import { useI18n } from "../i18n";
import { Select } from "../ui";

/**
 * The brands you shoot with, and which one is the main camera (the phone dresses like it).
 * Picking or dropping a brand keeps the main one valid (`setBrands`), so the phone's look never
 * depends on the order the chips were clicked in.
 */
export function MyBrands({ profile, onChange }: { profile: ShootyProfile; onChange(next: ShootyProfile): void }) {
  const { t } = useI18n();
  const brands = profile.brands ?? [];
  const main = mainBrandOf(profile);
  const toggle = (b: CameraBrand) => onChange(setBrands(profile, brands.includes(b) ? brands.filter((x) => x !== b) : [...brands, b]));
  return (
    <>
      <div className="ob-chips" role="group" aria-label={t("ob.cameras.title")}>
        {CAMERA_BRANDS.map((b) => {
          const on = brands.includes(b);
          return (
            <button key={b} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggle(b)}>
              {t(`brand.${b}`)}
            </button>
          );
        })}
      </div>
      {main && (
        <div className="main-brand">
          <div className="srow">
            <span>{t("profile.mainBrand")}</span>
            {brands.length > 1 ? (
              <Select<CameraBrand>
                label={t("profile.mainBrand")}
                value={main}
                onChange={(b) => onChange(setBrands(profile, brands, b))}
                options={brands.map((b) => ({ value: b, label: t(`brand.${b}`) }))}
              />
            ) : (
              <span>{t(`brand.${main}`)}</span>
            )}
          </div>
          <p className="meta">{t("profile.mainBrand.hint")}</p>
        </div>
      )}
    </>
  );
}
