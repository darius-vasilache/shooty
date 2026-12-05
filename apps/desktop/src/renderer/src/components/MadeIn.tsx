import { useI18n } from "../i18n";

/**
 * "Made in Romania" with the flag, the same everywhere it appears, and the author's link
 * (opens in the browser; the app itself stays offline).
 */
export function MadeIn({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <div className={`made ${className}`}>
      <span className="flag" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="label">{t("app.madeIn").replace(/\s*🇷🇴/u, "")}</span>
      {window.shooty.authorLink && (
        <button type="button" className="made-follow label" onClick={() => void window.shooty.openAuthor()}>
          {t("app.follow")} ›
        </button>
      )}
    </div>
  );
}
