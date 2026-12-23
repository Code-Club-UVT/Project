import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { MyProject } from "../api/projects";
import { AppIcon } from "../apps/AppIcon";
import { appRoute } from "../apps/appUrl";
import { useOpenTabs } from "../apps/OpenTabs";
import { Banner } from "../ui/Banner";
import { IconButton } from "../ui/Button";
import { RoleBadge } from "../ui/RoleBadge";
import { Skeleton } from "../ui/Skeleton";

/** The side menu with every app the user can open: its icon, name and role. Opens from the Apps button. */
export function AppsDrawer({
  open,
  onClose,
  apps,
  loading,
  failed,
  onRetry,
}: {
  open: boolean;
  onClose: () => void;
  apps: MyProject[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const { tabs } = useOpenTabs();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex">
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("apps.menu")}
        className="flex h-full w-[min(18.75rem,85vw)] flex-col gap-1 border-r-2 border-edge bg-card px-2 py-3"
      >
        <div className="flex items-center justify-between pr-1 pb-2 pl-3">
          <h2 className="text-h2">{t("apps.menu")}</h2>
          <IconButton ref={closeRef} label={t("common.close")} onClick={onClose}>
            <X aria-hidden="true" className="size-[18px]" />
          </IconButton>
        </div>
        <nav
          aria-label={t("apps.menu")}
          className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto"
        >
          {failed ? (
            <Banner
              kind="error"
              action={t("common.retry")}
              onAction={onRetry}
              className="rounded-md"
            >
              {t("apps.loadError")}
            </Banner>
          ) : loading ? (
            [0, 1, 2].map((key) => (
              <div key={key} className="flex items-center gap-2.5 px-3 py-2.5" aria-hidden="true">
                <Skeleton className="size-9 rounded-md" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3.5 w-14 rounded-full" />
                </div>
              </div>
            ))
          ) : apps.length === 0 ? (
            <p className="px-3 py-2 text-body text-ink-muted">{t("apps.empty")}</p>
          ) : (
            apps.map((app) => {
              const opened = tabs.find((tab) => tab.projectId === app.projectId);
              return (
                <Link
                  key={app.projectId}
                  to={appRoute(app.slug, opened?.path)}
                  onClick={onClose}
                  className="flex items-center gap-2.5 rounded-md px-3 py-2.5 hover:bg-bg"
                >
                  <AppIcon slug={app.slug} size="m" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-label">{app.name}</span>
                    <RoleBadge roleName={app.roleName} />
                  </span>
                  {opened && (
                    <span
                      role="img"
                      aria-label={t("apps.isOpen")}
                      title={t("apps.isOpen")}
                      className="size-2 shrink-0 rounded-full bg-accent"
                    />
                  )}
                </Link>
              );
            })
          )}
        </nav>
        <p className="px-3 pt-2 text-caption text-ink-muted">{t("apps.note")}</p>
      </aside>
      <button
        type="button"
        aria-label={t("common.close")}
        tabIndex={-1}
        onClick={onClose}
        className="flex-1 bg-cc-black/50"
      />
    </div>
  );
}
