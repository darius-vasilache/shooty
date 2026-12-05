import { useEffect, useState } from "react";
import type { ProjectSummary } from "../../../shared/types";
import { useI18n } from "../i18n";
import { IconButton, TextAction } from "../ui";

/**
 * Recent projects on the first screen: a session opens again with its people, folders,
 * reports and every review decision; files that didn't change aren't read again.
 */
export function RecentProjects({ onOpen }: { onOpen(id: string): void }) {
  const { t, intlLocale } = useI18n();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  useEffect(() => {
    void window.shooty.listProjects().then(setProjects);
  }, []);
  if (!projects?.length) return null;
  const date = new Intl.DateTimeFormat(intlLocale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <section className="recent rise" style={{ ["--d" as string]: "420ms" }} aria-labelledby="recent-title">
      <h2 id="recent-title" className="label">
        {t("projects.title")}
      </h2>
      <ul>
        {projects.slice(0, 8).map((p) => (
          <li key={p.id} className={p.applied ? "applied" : ""}>
            {/* The name opens it too: the whole text is one button. */}
            <button type="button" className="recent-text" disabled={!!p.applied} onClick={() => onOpen(p.id)}>
              <span className="recent-name">{p.name}</span>
              <span className="meta num">
                {[
                  date.format(new Date(p.updatedAt)),
                  t("count.files", { count: p.files }),
                  p.places ? t("count.places", { count: p.places }) : "",
                  p.applied ? t("projects.applied") : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </button>
            {!p.applied && <TextAction onClick={() => onOpen(p.id)}>{t("projects.open")} ›</TextAction>}
            <IconButton icon="x" size={13} label={t("projects.remove", { name: p.name })} onClick={async () => setProjects(await window.shooty.deleteProject(p.id))} />
          </li>
        ))}
      </ul>
    </section>
  );
}
