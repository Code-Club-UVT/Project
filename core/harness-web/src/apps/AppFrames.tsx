import { PlugZap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMatch } from "react-router-dom";
import type { MyProject } from "../api/projects";
import { config } from "../config";
import { Button } from "../ui/Button";
import { IconBubble } from "../ui/IconBubble";
import { Skeleton } from "../ui/Skeleton";
import { Spinner } from "../ui/Spinner";
import { useAppBridge } from "./AppBridge";
import { appPathFromRoute, appUrl } from "./appUrl";
import { useOpenTabs } from "./OpenTabs";

/** An app that has not finished loading after this long is shown as "did not load" with a way to try again. */
const LOAD_TIMEOUT_MS = 20_000;

type FrameStatus = "loading" | "ready" | "failed";

function AppFrame({
  app,
  initialPath,
  active,
}: {
  app: MyProject;
  initialPath: string;
  active: boolean;
}) {
  const { t } = useTranslation();
  const { host } = useAppBridge();
  const ref = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<FrameStatus>("loading");
  const [attempt, setAttempt] = useState(0);

  // Register with the host before the frame gets its address, so its first `ready` is answered.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` restarts the load (the frame is replaced).
  useEffect(() => {
    const frame = ref.current;
    if (!frame || !host) return;
    const unregister = host.register(app.slug, frame);
    frame.src = appUrl(config.basePath, app.slug, initialPath);
    const timer = setTimeout(
      () => setStatus((current) => (current === "loading" ? "failed" : current)),
      LOAD_TIMEOUT_MS,
    );
    return () => {
      clearTimeout(timer);
      unregister();
    };
  }, [host, app.slug, initialPath, attempt]);

  return (
    <div className={active ? "absolute inset-0" : "hidden"}>
      <iframe
        key={attempt}
        ref={ref}
        title={app.name}
        onLoad={() => setStatus("ready")}
        className="block size-full border-0 bg-card"
      />
      {status !== "ready" && (
        <div className="absolute inset-0 grid place-items-center bg-bg p-4">
          <div
            role={status === "failed" ? "alert" : "status"}
            className="flex w-full max-w-xs flex-col items-center gap-2.5 rounded-lg border-2 border-line bg-card px-5 py-6 text-center"
          >
            {status === "loading" ? (
              <>
                <Spinner className="size-7" />
                <p className="text-h2">{t("apps.opening", { name: app.name })}</p>
                <Skeleton className="h-3 w-40" />
              </>
            ) : (
              <>
                <IconBubble icon={PlugZap} color="yellow" size="l" />
                <p className="text-h2">{t("apps.failedTitle", { name: app.name })}</p>
                <p className="text-small text-ink-muted">{t("apps.failedText")}</p>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setStatus("loading");
                    setAttempt((current) => current + 1);
                  }}
                >
                  {t("common.retry")}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface Opened {
  slug: string;
  initialPath: string;
}

/**
 * One iframe per open tab. A frame loads the first time its tab is shown and stays mounted (hidden) when the user goes
 * elsewhere, so the app keeps its state. Closing the tab removes the frame.
 */
export function AppFrames({ apps }: { apps: MyProject[] }) {
  const match = useMatch("/app/:slug/*");
  const active = match?.params.slug ?? null;
  const rest = match?.params["*"];
  const { tabs } = useOpenTabs();
  const [opened, setOpened] = useState<Opened[]>([]);

  useEffect(() => {
    const openSlugs = new Set(
      tabs.flatMap((tab) =>
        apps.filter((app) => app.projectId === tab.projectId).map((app) => app.slug),
      ),
    );
    setOpened((previous) => {
      const kept = previous.filter((item) => openSlugs.has(item.slug));
      if (active && openSlugs.has(active) && !kept.some((item) => item.slug === active)) {
        return [...kept, { slug: active, initialPath: appPathFromRoute(rest) }];
      }
      return kept.length === previous.length ? previous : kept;
    });
  }, [active, rest, apps, tabs]);

  return (
    <>
      {opened.map((item) => {
        const app = apps.find((candidate) => candidate.slug === item.slug);
        return app ? (
          <AppFrame
            key={item.slug}
            app={app}
            initialPath={item.initialPath}
            active={item.slug === active}
          />
        ) : null;
      })}
    </>
  );
}
