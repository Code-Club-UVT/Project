import { Navigate, useLocation } from "react-router-dom";
import { useSession } from "../auth/useSession";
import { SplashScreen } from "../layout/SplashScreen";
import { Landing } from "../pages/Landing";
import { WorkspaceLayout } from "../workspace/WorkspaceLayout";

/**
 * `/` and everything under it. A visitor sees the landing page at `/` and is sent to log in from any other page (and
 * brought back afterwards); a logged-in user gets the workspace.
 */
export function RootLayout() {
  const { status } = useSession();
  const location = useLocation();

  if (status === "loading") return <SplashScreen />;
  if (status === "anonymous") {
    if (location.pathname === "/") return <Landing />;
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <WorkspaceLayout />;
}
