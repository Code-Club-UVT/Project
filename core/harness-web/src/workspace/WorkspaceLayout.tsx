import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router-dom";
import { toProblem } from "../api/problem";
import { AppBridgeProvider } from "../apps/AppBridge";
import { AppFrames } from "../apps/AppFrames";
import { OpenTabsProvider } from "../apps/OpenTabs";
import { visibleApps } from "../apps/visibleApps";
import { useMyProjects } from "../auth/useMyProjects";
import { Banner } from "../ui/Banner";
import { AppsDrawer } from "./AppsDrawer";
import type { WorkspaceContext } from "./context";
import { Header } from "./Header";
import { TabBar } from "./TabBar";

/**
 * What a logged-in user sees: the header, the tabs, and below them the page (Home) or the app of the open tab. Each
 * open app runs in its own iframe, kept mounted so it keeps its state.
 */
export function WorkspaceLayout() {
  const { t } = useTranslation();
  const projects = useMyProjects();
  const apps = useMemo(() => visibleApps(projects.data ?? []), [projects.data]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const context: WorkspaceContext = { apps, loadingApps: projects.isPending };
  const offline = projects.isError && toProblem(projects.error).code === "Network";

  return (
    <AppBridgeProvider apps={apps}>
      <OpenTabsProvider apps={apps} appsReady={projects.isSuccess}>
        <div className="flex h-dvh flex-col">
          <Header onOpenApps={() => setDrawerOpen(true)} />
          {projects.isError && (
            <Banner
              kind={offline ? "offline" : "error"}
              action={t("common.retry")}
              onAction={() => void projects.refetch()}
              className="shrink-0 border-x-0"
            >
              {offline ? t("errors.Network") : t("apps.loadError")}
            </Banner>
          )}
          <TabBar apps={apps} />
          <main className="relative min-h-0 flex-1 overflow-auto">
            <Outlet context={context} />
            <AppFrames apps={apps} />
          </main>
        </div>
        <AppsDrawer
          open={drawerOpen}
          onClose={closeDrawer}
          apps={apps}
          loading={projects.isPending}
          failed={projects.isError}
          onRetry={() => void projects.refetch()}
        />
      </OpenTabsProvider>
    </AppBridgeProvider>
  );
}
