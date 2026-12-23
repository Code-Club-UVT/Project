import { House, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useMatch, useNavigate } from "react-router-dom";
import type { MyProject } from "../api/projects";
import { AppIcon } from "../apps/AppIcon";
import { appRoute } from "../apps/appUrl";
import { useOpenTabs } from "../apps/OpenTabs";
import { cx } from "../ui/cx";

const tab = (active: boolean) =>
  cx(
    "flex shrink-0 items-center rounded-t-md",
    active
      ? "bg-bg text-label text-ink shadow-[inset_0_3px_0_var(--accent)]"
      : "text-small text-ink-muted hover:text-ink",
  );

/** Home (always there, never closeable) and one tab for each app the user has open. */
export function TabBar({ apps }: { apps: MyProject[] }) {
  const { t } = useTranslation();
  const { tabs, close } = useOpenTabs();
  const navigate = useNavigate();
  const activeSlug = useMatch("/app/:slug/*")?.params.slug;
  const homeActive = useMatch({ path: "/", end: true }) !== null;

  return (
    <nav
      aria-label={t("apps.tabs")}
      className="flex shrink-0 items-end gap-1 overflow-x-auto border-b-2 border-line bg-bg-alt px-3 pt-2"
    >
      <div className={tab(homeActive)}>
        <Link
          to="/"
          aria-current={homeActive ? "page" : undefined}
          className="flex items-center gap-2 px-3 py-2"
        >
          <House aria-hidden="true" className="size-[15px]" />
          {t("apps.home")}
        </Link>
      </div>
      {tabs.map((open) => {
        const app = apps.find((candidate) => candidate.projectId === open.projectId);
        if (!app) return null;
        const active = app.slug === activeSlug;
        return (
          <div key={app.projectId} className={tab(active)}>
            <Link
              to={appRoute(app.slug, open.path)}
              title={t("apps.role", { role: app.roleName })}
              aria-current={active ? "page" : undefined}
              className="flex items-center gap-2 py-2 pr-1 pl-3"
            >
              <AppIcon slug={app.slug} size="s" />
              <span className="max-w-32 truncate">{app.name}</span>
            </Link>
            <button
              type="button"
              aria-label={t("apps.close", { name: app.name })}
              title={t("apps.close", { name: app.name })}
              className="mr-1.5 rounded-sm p-1 text-ink-muted hover:text-ink"
              onClick={() => {
                close(app.projectId);
                if (active) navigate("/");
              }}
            >
              <X aria-hidden="true" className="size-[13px]" />
            </button>
          </div>
        );
      })}
    </nav>
  );
}
