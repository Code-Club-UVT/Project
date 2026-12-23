import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router-dom";
import { useOpenTabs } from "../apps/OpenTabs";
import { Skeleton } from "../ui/Skeleton";
import { Spinner } from "../ui/Spinner";
import { useWorkspace } from "./context";

/**
 * `/app/<slug>/...`: the iframe itself is drawn by AppFrames (so it survives tab switches). This route opens the app's
 * tab if it is not open yet (a link or a bookmark), and sends the user home when the slug is not one of their apps.
 */
export function AppRoute() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const { apps, loadingApps } = useWorkspace();
  const { open, ready } = useOpenTabs();
  const app = apps.find((candidate) => candidate.slug === slug);
  const projectId = app?.projectId;

  useEffect(() => {
    if (ready && projectId) open(projectId);
  }, [ready, projectId, open]);

  if (loadingApps || !ready) {
    return (
      <div role="status" className="absolute inset-0 grid place-items-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner className="size-7" />
          <Skeleton className="h-3 w-40" />
          <span className="sr-only">{t("common.loading")}</span>
        </div>
      </div>
    );
  }
  if (!app) return <Navigate to="/" replace />;
  return null;
}
